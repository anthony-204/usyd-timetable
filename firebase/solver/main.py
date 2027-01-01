from firebase_functions import https_fn, options
import json
import traceback

from lib.solver import solve

@https_fn.on_request(
    cors=options.CorsOptions(cors_origins="*", cors_methods=["POST", "OPTIONS"]),
    memory=options.MemoryOption.MB_1024,
    timeout_sec=60,
)
def auto_timetable(req: https_fn.Request) -> https_fn.Response:
    if req.method == 'OPTIONS':
        return https_fn.Response('', status=204)

    if req.method != 'POST':
        return https_fn.Response(json.dumps({'error': 'Method not allowed'}), status=405, mimetype='application/json')

    try:
        payload = req.get_json(silent=True) or {}
        result = solve(payload)
        return https_fn.Response(json.dumps(result), status=200, mimetype='application/json')
    except Exception as error:  # noqa: BLE001
        traceback.print_exc()
        return https_fn.Response(json.dumps({'error': str(error)}), status=500, mimetype='application/json')
