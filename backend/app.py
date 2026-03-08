from flask import Flask, request, jsonify, send_file
from flask_cors import CORS
import yfinance as yf
import io
from datetime import datetime

app = Flask(__name__)
CORS(app)

INTERVAL_LIMITS = {
    '15m': 60,
    '30m': 60,
    '1h': 730,
}

INTERVAL_LABELS = {
    '15m': '15min',
    '30m': '30min',
    '1h': '1hr',
}

CONTRACTS = {
    'NQ': 'NQ=F',
    'ES': 'ES=F',
    'Gold': 'GC=F',
    'Silver': 'SI=F',
}


@app.route('/api/fetch-data', methods=['POST'])
def fetch_data():
    data = request.get_json()
    if not data:
        return jsonify({'error': 'Request body is required'}), 400

    interval = data.get('interval')
    start_date = data.get('startDate')
    end_date = data.get('endDate')
    contract = data.get('contract', 'NQ')

    if not all([interval, start_date, end_date]):
        return jsonify({'error': 'interval, startDate, and endDate are required'}), 400

    if interval not in INTERVAL_LIMITS:
        return jsonify({'error': f'Invalid interval. Choose from: {", ".join(INTERVAL_LIMITS.keys())}'}), 400

    if contract not in CONTRACTS:
        return jsonify({'error': f'Invalid contract. Choose from: {", ".join(CONTRACTS.keys())}'}), 400

    try:
        start = datetime.strptime(start_date, '%Y-%m-%d')
        end = datetime.strptime(end_date, '%Y-%m-%d')
    except ValueError:
        return jsonify({'error': 'Invalid date format. Use YYYY-MM-DD'}), 400

    if end <= start:
        return jsonify({'error': 'End date must be after start date'}), 400

    delta_days = (end - start).days
    max_days = INTERVAL_LIMITS[interval]
    if delta_days > max_days:
        return jsonify({
            'error': f'Date range of {delta_days} days exceeds the {max_days}-day limit for {interval} interval'
        }), 400

    if end > datetime.now():
        return jsonify({'error': 'End date cannot be in the future'}), 400

    try:
        ticker_symbol = CONTRACTS[contract]
        ticker = yf.Ticker(ticker_symbol)
        df = ticker.history(start=start_date, end=end_date, interval=interval)

        if df.empty:
            return jsonify({'error': 'No data available for the selected date range and interval'}), 404

        df = df[['Open', 'High', 'Low', 'Close', 'Volume']]
        df.index.name = 'DateTime'

        output = io.StringIO()
        df.to_csv(output)
        output.seek(0)

        label = INTERVAL_LABELS[interval]
        filename = f'{contract}_Futures_{label}_{start_date}_to_{end_date}.csv'

        return send_file(
            io.BytesIO(output.getvalue().encode('utf-8')),
            mimetype='text/csv',
            as_attachment=True,
            download_name=filename
        )

    except Exception as e:
        return jsonify({'error': f'Data fetch failed: {str(e)}'}), 500


@app.route('/api/health', methods=['GET'])
def health():
    return jsonify({'status': 'ok'})


if __name__ == '__main__':
    import os
    port = int(os.environ.get('PORT', 5000))
    app.run(host='0.0.0.0', port=port)
