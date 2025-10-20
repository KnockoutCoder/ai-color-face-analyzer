// Netlify Serverless Function - Gemini Proxy
// Keeps your Gemini API key secure on the server

const fetch = require('node-fetch');

exports.handler = async (event, context) => {
    // Only allow POST requests
    if (event.httpMethod !== 'POST') {
        return {
            statusCode: 405,
            body: JSON.stringify({ error: 'Method not allowed' })
        };
    }

    try {
        const { imageData } = JSON.parse(event.body || '{}');

        if (!imageData) {
            return {
                statusCode: 400,
                body: JSON.stringify({ error: 'Missing required imageData' })
            };
        }

        // Prompt mirrors the one used in the frontend previously
        const prompt = `Analyze this selfie photo carefully. Look at facial features to determine face shape. IMPORTANT: For necklines array, select 3 different necklines that complement the face shape: Round face = Deep V, Boat neck, Off-shoulder. Square face = Scoop, Asymmetric, Cowl neck. Heart face = Crew neck, High neck, Bateau. Diamond face = Sweetheart, Halter, Cowl neck. Oblong face = Crew neck, Boat neck, High neck. Oval face = Any 3 from: V-neck, Scoop, Sweetheart, Boat neck, Off-shoulder. Return JSON: {"season":"[actual color season]","undertone":"[cool/warm/neutral]","faceShape":"[Round/Square/Heart/Diamond/Oblong/Oval]","foundation":["#hex1","#hex2","#hex3"],"lipstick":["#hex1","#hex2","#hex3"],"blush":["#hex1","#hex2","#hex3"],"necklines":["[exactly 3 necklines from the list above for this face shape]"],"fashionTips":"[personalized advice]"}`;

        const url = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-goog-api-key': process.env.GEMINI_API_KEY
            },
            body: JSON.stringify({
                contents: [{
                    parts: [
                        { text: prompt },
                        { 
                            inline_data: { 
                                mime_type: 'image/jpeg',
                                data: imageData
                            }
                        }
                    ]
                }],
                generationConfig: {
                    temperature: 0.7,
                    topK: 40,
                    topP: 0.9,
                    maxOutputTokens: 4096
                }
            })
        });

        if (!response.ok) {
            const errText = await response.text();
            console.error('Gemini API error:', errText);
            return {
                statusCode: response.status,
                body: JSON.stringify({ error: 'Gemini API error', details: errText })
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


