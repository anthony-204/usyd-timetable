# Weekline

A timetable planner for University of Sydney students. Search by code or name, compare classes on a weekly grid and keep several plans in the same browser.

[Open Weekline](https://weekline-usyd.vercel.app/) · [Sydney Timetable](https://timetable.sydney.edu.au/odd/timetable/#subjects)

The screenshot uses illustrative units and times.

![Weekline with four example units scheduled across five weekdays](docs/timetable.png)

## planning

- Choose a class by clicking, tapping or dragging. Linked sessions move together. Clash checks use teaching dates when available.
- Add events and compare plans with local autosave, undo and redo. Use the day view on phones or switch to the full week.
- Set available days, hours, delivery preferences and breaks for Auto-timetable.
- Export a PNG or a calendar file with Sydney daylight saving accounted for.

Press `/` to search and `?` to see keyboard shortcuts. The [About page](https://weekline-usyd.vercel.app/about) explains the timetable data and includes an interactive clash example.

## installation and offline use

Open Weekline online first. Choose **Install Weekline** in Settings when your browser offers it. On iPhone or iPad, use **Share** then **Add to Home Screen** in Safari.

After the app finishes caching, you can reopen and edit saved plans offline. The browser solver can use the class options saved with each plan. Live searches and class updates need a connection. Finish editing before choosing **Update and reload**.

## local development

Use Node.js 24 and npm. From the project root, run the following commands.

```sh
npm ci
npm run dev
```

`npm ci` installs both sets of locked dependencies. The development script starts Vite. To check and preview the production client, run the following commands from the root.

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run preview
```

GitHub Actions checks the planner and solver on pull requests and pushes to `main`. Vercel automatically deploys `main` to [weekline-usyd.vercel.app](https://weekline-usyd.vercel.app/).

## architecture

Vite serves the React and TypeScript client and proxies live searches to the public Sydney Timetable draft schedule. The production output is in `client/dist`. Vercel serves the same proxy under `api/timetable` and runs the Python OR-Tools solver at `/api/auto`. A browser solver handles local development and service outages. The interface uses shadcn/ui components adapted with Radix, Lucide and Inter.

To test the Python solver separately, use a Python 3.12 virtual environment with `pip install -r api/requirements.txt` and run `python -m unittest discover -s tests`.

## data and credits

This unofficial planner does not enrol students or reserve places. Draft classes can change. Check the University timetable before making decisions. Plans and preferences autosave under `weekline.v1` in local storage for this site. Clearing site data removes them. Unit lookups use the public schedule, and the server solver receives scheduling constraints without unit names or event details. No timetable dataset is distributed.

Adapted from [DevSoc UNSW’s Notangles](https://github.com/devsoc-unsw/notangles). This product includes software developed by DevSoc UNSW. Changes include USYD data integration, the planner interface, date-aware scheduling, local autosave and exports.

See the [original licence and non-commercial extension](LICENSE), [GNU AGPL v3](AGPL-3.0.txt) and [notices](NOTICE.md).
