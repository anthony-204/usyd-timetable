"""Select linked classes using the teaching-date conflicts computed by Weekline."""
from typing import Any


def solve(payload: dict[str, Any]) -> dict[str, Any]:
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
