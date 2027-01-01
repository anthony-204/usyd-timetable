# Weekline

A timetable planner for University of Sydney students. Search by unit code or name, compare class times in the week and keep several plans in the same browser.

[Existing demo](https://notangles-usyd-static.vercel.app/) · [Sydney Timetable](https://timetable.sydney.edu.au/odd/timetable/#subjects)

The demo runs the earlier release. The screenshot shows this redesign with illustrative units and times.

![Weekline with four example units scheduled across five weekdays](docs/timetable.png)

## planning

- Choose a class by clicking, tapping or dragging. Linked sessions move together. Clash checks use teaching dates when available.
- Add events and compare plans with local autosave, undo and redo. Use the day view on phones or switch to the full week.
- Set available days, hours, delivery preferences and breaks for Auto-timetable.
- Export a PNG or a calendar file with Sydney daylight saving accounted for.

## local development

Use npm and Node.js 22.15+ or 24+. From the project root, run the following commands.

```sh
npm ci
npm run dev
```

The development script installs the client dependencies and starts Vite. To check and preview the production client, run the following commands from the root.

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run preview
```

Vite serves the React and TypeScript client and proxies live searches to the public Sydney Timetable draft schedule. The production output is in `client/dist`. Vercel serves the same proxy under `api/timetable` and runs the Python OR-Tools solver at `/api/auto`. A browser solver handles local development and service outages. The interface uses shadcn/ui components adapted with Radix, Lucide and Inter.

To test the Python solver separately, use a Python 3.12 virtual environment with `pip install -r api/requirements.txt` and run `python -m unittest discover -s tests`.

## data and credits

This unofficial planner does not enrol students or reserve places. Draft classes can change. Check the University timetable before making decisions. Plans and preferences stay in browser storage. Unit lookups use the public schedule, and the solver receives anonymous scheduling constraints. No timetable dataset is distributed.

Adapted from [DevSoc UNSW’s Notangles](https://github.com/devsoc-unsw/notangles). This product includes software developed by DevSoc UNSW. Changes include USYD data integration, the planner interface, date-aware scheduling, local storage migration and exports.

See the [original licence and non-commercial extension](LICENSE), [GNU AGPL v3](AGPL-3.0.txt) and [notices](NOTICE.md).
