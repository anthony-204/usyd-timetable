"""Bridge JSON request bodies to the OR-Tools auto.py solver."""
from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from .auto import sols


@dataclass
class PeriodInfo:
    periodsPerClass: int
    periodTimes: list[int]
    durations: list[float]


@dataclass
class TimetableRequest:
    start: int
    end: int
    days: str
    gap: int
    maxdays: int
    periodInfo: list[PeriodInfo]


def parse_request(payload: dict[str, Any]) -> TimetableRequest:
    period_list = payload.get('periodInfoList') or payload.get('periodInfo') or []
    periods = [
        PeriodInfo(
            periodsPerClass=int(item.get('periodsPerClass') or 1),
            periodTimes=[int(x) for x in item.get('periodTimes') or []],
            durations=[float(x) for x in item.get('durations') or []],
        )
        for item in period_list
    ]
    return TimetableRequest(
        start=int(payload['start']),
        end=int(payload['end']),
        days=str(payload['days']),
        gap=int(payload['gap']),
        maxdays=int(payload['maxdays']),
        periodInfo=periods,
    )


def solve_choices(payload: dict[str, Any]) -> dict[str, Any]:
    """Allocate one linked option per group using client-checked teaching dates."""
    from ortools.sat.python import cp_model

    groups, weekdays = payload['choices'], payload['weekdays']
    if len(weekdays) > 4000 or len(groups) > 300 or len(payload['incompatible']) > 150000:
        raise ValueError('Timetable is too large')
    model = cp_model.CpModel()
    options = [model.NewBoolVar(f'option{i}') for i in range(len(weekdays))]
    days = [model.NewBoolVar(f'day{i}') for i in range(7)]
    for group in groups:
        model.AddExactlyOne(options[i] for i in group)
    for i, used in enumerate(weekdays):
        for day in used:
            model.AddImplication(options[i], days[day])
    for a, b in payload['incompatible']:
        model.AddAtMostOne(options[a], options[b])
    model.Add(sum(days) <= int(payload['max']))
    model.Minimize(sum(rank * options[i] for g in groups for rank, i in enumerate(g)))
    solver = cp_model.CpSolver()
    solver.parameters.max_time_in_seconds = 5
    solver.parameters.num_search_workers = 1
    if solver.Solve(model) not in (cp_model.FEASIBLE, cp_model.OPTIMAL):
        return {'chosen': []}
    return {'chosen': [next(i for i in g if solver.Value(options[i])) for g in groups]}


def solve(payload: dict[str, Any]) -> dict[str, Any]:
    if 'choices' in payload:
        return solve_choices(payload)
    request = parse_request(payload)
    times, optimal = sols(request)
    return {'given': times, 'optimal': optimal}
