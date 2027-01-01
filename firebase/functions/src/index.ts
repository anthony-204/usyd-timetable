import * as functions from 'firebase-functions';
import * as https from 'node:https';

const fetchUsydSubjects = (year: number, search: string): Promise<Record<string, unknown>> => {
  const parity = year % 2 === 0 ? 'even' : 'odd';
  const body = `search-term=${encodeURIComponent(search)}`;

  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        hostname: 'timetable.sydney.edu.au',
        path: `/${parity}/rest/timetable/subjects`,
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Content-Length': Buffer.byteLength(body),
          Referer: `https://timetable.sydney.edu.au/${parity}/timetable/`,
        },
      },
      (response) => {
        let data = '';
        response.on('data', (chunk) => {
          data += chunk;
        });
        response.on('end', () => {
          if (response.statusCode && response.statusCode >= 400) {
            reject(new Error(`USYD API returned ${response.statusCode}`));
            return;
          }
          try {
            resolve(JSON.parse(data));
          } catch (error) {
            reject(error);
          }
        });
      },
    );
    req.on('error', reject);
    req.write(body);
    req.end();
  });
};

export const timetableSubjects = functions.https.onRequest(async (req, res) => {
  res.set('Access-Control-Allow-Origin', '*');
  if (req.method === 'OPTIONS') {
    res.status(204).send('');
    return;
  }
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const search = typeof req.query.search === 'string' ? req.query.search : '';
  const year = parseInt(
    typeof req.query.year === 'string' ? req.query.year : String(new Date().getFullYear()),
    10,
  );

  try {
    const subjects = await fetchUsydSubjects(year, search);
    res.status(200).json({ subjects });
  } catch (error) {
    console.error(error);
    res.status(502).json({ error: 'Failed to fetch from USYD timetable API' });
  }
});
