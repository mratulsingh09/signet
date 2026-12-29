"""Compatibility support for bounded SHACL-AF filter-shape node expressions.

pyshacl 0.40.2 parses ``sh:filterShape`` / ``sh:nodes`` node expressions but
its evaluation branch calls ``filter_shape.validate(data_graph, n)`` with the
wrong arguments, so any filter shape expression raises ``AttributeError``
(``RdfLibDataGraph`` has no ``sparql_mode``). The branch is explicitly marked
as untested upstream.

The SHACL-AF runtime sidecar supports the bounded filter-shape form by
patching pyshacl's node-expression evaluation in the worker process:

- the active ``SHACLExecutor`` is carried through a context variable while
  ``ExpressionConstraint`` and ``TripleRule`` evaluate node expressions;
- ``sh:filterShape`` + ``sh:nodes`` evaluates ``sh:nodes`` recursively and
  validates each candidate node against the filter shape using the real
  ``Shape.validate(executor, data_graph, candidate)`` path;
- nested filter shapes are bounded to 8 levels and malformed/ambiguous
  expressions fail closed with ``ReportableRuntimeError``.

Shapes are still prepared and bounded by the registry before reaching this
sidecar; the patch only fixes execution semantics for the supported form.
"""

from __future__ import annotations

import contextvars
from typing import Any, Callable

from rdflib import BNode
from pyshacl.consts import SH_filterShape, SH_message, SH_nodes
from pyshacl.errors import ReportableRuntimeError
import pyshacl.constraints.advanced as advanced_constraints
import pyshacl.helper.expression_helper as expression_helper
import pyshacl.rules.triple as triple_rules

MAX_FILTER_SHAPE_DEPTH = 8

_CURRENT_EXECUTOR: contextvars.ContextVar[Any] = contextvars.ContextVar(
    "signet_shacl_executor", default=None
)
_FILTER_SHAPE_DEPTH: contextvars.ContextVar[int] = contextvars.ContextVar(
    "signet_shacl_filter_shape_depth", default=0
)

_installed = False


def _make_nodes_from_node_expression(
    original: Callable[..., Any],
) -> Callable[..., Any]:
    def nodes_from_node_expression(expr, focus_node, data_graph, sg, recurse_depth=0):
        if isinstance(expr, BNode):
            filter_shapes = set(sg.objects(expr, SH_filterShape))
            nodes_exprs = set(sg.objects(expr, SH_nodes))
            if filter_shapes or nodes_exprs:
                if len(filter_shapes) != 1 or len(nodes_exprs) != 1:
                    raise ReportableRuntimeError(
                        "A sh:filterShape node expression requires exactly one sh:filterShape and one sh:nodes."
                    )
                other_predicates = {
                    predicate
                    for predicate, _obj in sg.predicate_objects(expr)
                    if predicate not in (SH_message, SH_filterShape, SH_nodes)
                }
                if other_predicates:
                    raise ReportableRuntimeError(
                        "A sh:filterShape node expression must not combine sh:filterShape/sh:nodes with other expression predicates."
                    )
                executor = _CURRENT_EXECUTOR.get()
                if executor is None:
                    raise ReportableRuntimeError(
                        "A sh:filterShape node expression requires a SHACL validation executor."
                    )
                depth = _FILTER_SHAPE_DEPTH.get()
                if depth >= MAX_FILTER_SHAPE_DEPTH:
                    raise ReportableRuntimeError(
                        f"sh:filterShape nesting exceeds the {MAX_FILTER_SHAPE_DEPTH}-level limit."
                    )
                filter_node = next(iter(filter_shapes))
                try:
                    filter_shape = sg.lookup_shape_from_node(filter_node)
                except KeyError as err:
                    raise ReportableRuntimeError(
                        f"The sh:filterShape shape {filter_node} is not a well-formed shape in this shapes graph."
                    ) from err
                candidates = nodes_from_node_expression(
                    next(iter(nodes_exprs)),
                    focus_node,
                    data_graph,
                    sg,
                    recurse_depth=recurse_depth + 1,
                )
                token = _FILTER_SHAPE_DEPTH.set(depth + 1)
                try:
                    passing = set()
                    for candidate in candidates:
                        if candidate is None:
                            continue
                        conforms, _reports = filter_shape.validate(
                            executor, data_graph, candidate
                        )
                        if conforms:
                            passing.add(candidate)
                    return passing
                finally:
                    _FILTER_SHAPE_DEPTH.reset(token)
        return original(expr, focus_node, data_graph, sg, recurse_depth=recurse_depth)

    return nodes_from_node_expression


def install_pyshacl_node_expression_compat() -> None:
    """Install the filter-shape execution fix once per worker process."""
    global _installed
    if _installed:
        return
    wrapped = _make_nodes_from_node_expression(expression_helper.nodes_from_node_expression)
    expression_helper.nodes_from_node_expression = wrapped
    advanced_constraints.nodes_from_node_expression = wrapped
    triple_rules.nodes_from_node_expression = wrapped

    original_expression_evaluate = advanced_constraints.ExpressionConstraint.evaluate

    def evaluate_with_executor(
        self, executor, data_graph, focus_value_nodes, _evaluation_path
    ):
        token = _CURRENT_EXECUTOR.set(executor)
        try:
            return original_expression_evaluate(
                self, executor, data_graph, focus_value_nodes, _evaluation_path
            )
        finally:
            _CURRENT_EXECUTOR.reset(token)

    advanced_constraints.ExpressionConstraint.evaluate = evaluate_with_executor

    original_triple_apply = triple_rules.TripleRule.apply

    def apply_with_executor(
        self, data_graph, focus_nodes=None, target_graph_identifier=None
    ):
        token = _CURRENT_EXECUTOR.set(self.executor)
        try:
            return original_triple_apply(
                self, data_graph, focus_nodes, target_graph_identifier
            )
        finally:
            _CURRENT_EXECUTOR.reset(token)

    triple_rules.TripleRule.apply = apply_with_executor
    _installed = True
