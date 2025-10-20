// Netlify Serverless Function - Pexels Proxy
// Keeps your Pexels API key secure on the server

const fetch = require('node-fetch');

exports.handler = async (event, context) => {
    if (event.httpMethod !== 'GET') {
        return {
            statusCode: 405,
            body: JSON.stringify({ error: 'Method not allowed' })
        };
    }

    try {
        const { query, per_page = 10 } = event.queryStringParameters || {};

        if (!query) {
            return {
                statusCode: 400,
                body: JSON.stringify({ error: 'Missing search query' })
            };
        }

        const url = `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=${per_page}`;

        const response = await fetch(url, {
            headers: {
                'Authorization': process.env.PEXELS_API_KEY
            }
        });

        if (!response.ok) {
            const error = await response.text();
            console.error('Pexels API error:', error);
            return {
                statusCode: response.status,
                body: JSON.stringify({ error: 'Pexels API error', details: error })
            };
        }

        const data = await response.json();

        return {
            statusCode: 200,
            headers: {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
            },
            body: JSON.stringify(data)
        };
    } catch (error) {
        console.error('Function error:', error);
        return {
            statusCode: 500,
            body: JSON.stringify({ error: 'Internal server error', message: error.message })
        };
    }
};


