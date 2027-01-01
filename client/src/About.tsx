import { ArrowLeft, ChevronRight, CircleCheck, Moon, Sun, TriangleAlert } from 'lucide-react';
import { useState } from 'react';

import { Icon } from './ui';

const repo = 'https://github.com/anthony-204/usyd-timetable';

function Example() {
  const [early, setEarly] = useState(false);
  return (
    <figure className="example">
      <div className="example-title">
        <strong>Example week</strong>
        <span aria-live="polite" className={early ? 'issue' : ''}>
          {early ? (
            <>
              <TriangleAlert /> 1 clash
            </>
          ) : (
            <>
              <CircleCheck /> No clashes
            </>
          )}
        </span>
      </div>
      <div className="example-week" aria-label="Illustrative timetable">
        <span />
        <span>Monday</span>
        <span>Tuesday</span>
        <span>Wednesday</span>
        {['9 am', '10 am', '11 am', '12 pm'].map((h, i) => (
          <span className="demo-time" key={h} style={{ gridRow: i + 2 }}>
            {h}
          </span>
        ))}
        <div className="demo-class demo-maths">
          <strong>MATH2053</strong>Lecture
        </div>
        <div className="demo-class demo-data">
          <strong>DATA2102</strong>Workshop
        </div>
        <div className="demo-class demo-econ">
          <strong>ECON1023</strong>Lecture
        </div>
        <div className={'demo-class demo-tutorial' + (early ? ' conflict' : '')}>
          <strong>COMP2014</strong>Tutorial
        </div>
      </div>
      <figcaption>
        <div>
          <strong>COMP2014 tutorial</strong>
          <span aria-live="polite">
            {early ? 'Overlaps the maths lecture on Monday.' : 'Fits between your other classes.'}
          </span>
        </div>
        <div className="segmented" role="group" aria-label="Example tutorial time">
          <button aria-pressed={early} onClick={() => setEarly(true)}>
            Mon 10 am
          </button>
          <button aria-pressed={!early} onClick={() => setEarly(false)}>
            Wed 9 am
          </button>
        </div>
      </figcaption>
    </figure>
  );
}

export function About({
  back,
  dark,
  toggle,
  term,
}: {
  back: () => void;
  dark: boolean;
  toggle: () => void;
  term: string;
}) {
  const year = Number(term.slice(-4)) || new Date().getFullYear();
  return (
    <div className="about-page">
      <header>
        <div className="brand">
          <img src="/mark.svg" alt="" width="28" height="28" />
          <strong>Weekline</strong>
        </div>
        <span className="space" />
        <Icon label={dark ? 'Light mode' : 'Dark mode'} onClick={toggle}>
          {dark ? <Sun /> : <Moon />}
        </Icon>
        <button className="btn outline" onClick={back}>
          <ArrowLeft />
          Back to planner
        </button>
      </header>
      <main className="about-content">
        <div className="about-intro">
          <div>
            <h1 tabIndex={-1}>About Weekline</h1>
            <p>Weekline is an unofficial timetable planner for University of Sydney students.</p>
            <p>
              Compare class times, add personal events and save different versions of your week. Export your plan as an
              image or add teaching dates to your calendar.
            </p>
            <button className="btn primary" onClick={back}>
              Open planner <ChevronRight />
            </button>
          </div>
          <Example />
        </div>
        <section>
          <h2>Planning a week</h2>
          <div>
            <p>
              <strong>Choose a time.</strong> Select an activity to preview alternatives on the grid. Tap a dashed
              option or drag a class to it. Linked sessions move together.
            </p>
            <p>
              <strong>Check clashes.</strong> Two classes at the same time can fit if they run in different weeks.
              Weekline checks for shared teaching dates. When dates are missing, it flags any overlap on the same
              weekday.
            </p>
            <p>
              <strong>Auto-timetable.</strong> Set your available days, hours and breaks. Weekline looks for one option
              per activity around your events and pinned choices. If it can’t find a fit, your plan stays as it was.
            </p>
          </div>
        </section>
        <section>
          <h2>Timetable data</h2>
          <div>
            <p>
              Unit searches use the University’s{' '}
              <a href={'https://timetable.sydney.edu.au/' + (year % 2 ? 'odd' : 'even') + '/timetable/#subjects'}>
                Sydney Timetable
              </a>{' '}
              draft schedule. Times, rooms and availability can change. Offline, you’ll see the classes saved with your
              plan.
            </p>
            <p>
              Weekline is independent of the University. Planning here does not enrol you or reserve a place. Confirm
              your classes with the University.
            </p>
          </div>
        </section>
        <section>
          <h2>Privacy and storage</h2>
          <div>
            <p>
              Plans and preferences stay in this browser on this device. Clearing site data removes them. Searches go to
              Sydney Timetable through Weekline. The automatic solver receives scheduling constraints without unit names
              or event details and can also run locally.
            </p>
            <p>Anyone with a copied event link can read its details. Only share links you’re comfortable passing on.</p>
          </div>
        </section>
        <section>
          <h2>Credits and feedback</h2>
          <div>
            <p>
              Weekline adapts <a href="https://github.com/devsoc-unsw/notangles">Notangles</a> for USYD. This product
              includes software developed by DevSoc UNSW.
            </p>
            <p className="about-links">
              <a href={repo}>GitHub repository</a>
              <a href={repo + '/issues'}>Send feedback</a>
              <a href={repo + '/commits/main'}>Changelog</a>
            </p>
            <p className="about-links legal">
              <a href="/LICENSE">Licence and extension</a>
              <a href="/AGPL-3.0.txt">AGPL v3</a>
              <a href="/NOTICE.md">Credits</a>
              <a href="/third-party.txt">Third-party licences</a>
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
