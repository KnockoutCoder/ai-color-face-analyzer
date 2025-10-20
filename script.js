// ========================================
// State Management
// ========================================
const state = {
    uploadedImage: null,
    analysisData: null,
    currentResults: null,
    isProcessing: false
};

// ========================================
// DOM Elements
// ========================================
const elements = {
    photoInput: document.getElementById('photoInput'),
    uploadArea: document.getElementById('uploadArea'),
    previewSection: document.getElementById('previewSection'),
    imageCanvas: document.getElementById('imageCanvas'),
    analyzeBtn: document.getElementById('analyzeBtn'),
    changePhotoBtn: document.getElementById('changePhotoBtn'),
    uploadSection: document.getElementById('uploadSection'),
    analysisSection: document.getElementById('analysisSection'),
    analysisStatus: document.getElementById('analysisStatus'),
    resultsSection: document.getElementById('resultsSection'),
    faceShapeResult: document.getElementById('faceShapeResult'),
    seasonResult: document.getElementById('seasonResult'),
    undertoneResult: document.getElementById('undertoneResult'),
    foundationPalette: document.getElementById('foundationPalette'),
    lipstickPalette: document.getElementById('lipstickPalette'),
    blushPalette: document.getElementById('blushPalette'),
    fashionTips: document.getElementById('fashionTips'),
    necklinesDisplay: document.getElementById('necklinesDisplay'),
    outfitGallery: document.getElementById('outfitGallery'),
    tryAnotherBtn: document.getElementById('tryAnotherBtn')
};

// ========================================
// Configuration
// ========================================
const CONFIG = {
    // Serverless function endpoints (keys are stored on server)
    GEMINI_FUNCTION_URL: '/.netlify/functions/gemini-analyze',
    PEXELS_FUNCTION_URL: '/.netlify/functions/pexels-search'
};

// ========================================
// Initialization
// ========================================
async function initializeApp() {
    console.log('Initializing AI Color Analyzer with Gemini 2.5...');
    
    // Setup event listeners
    setupEventListeners();
    
    console.log('App initialized successfully!');
}

// ========================================
// Image Processing
// ========================================
async function convertImageToBase64(imageFile) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            // Remove the data:image/jpeg;base64, prefix
            const base64 = reader.result.split(',')[1];
            // Compress the image data for faster processing
            const compressedBase64 = compressImageData(base64);
            resolve(compressedBase64);
        };
        reader.onerror = reject;
        reader.readAsDataURL(imageFile);
    });
}

function compressImageData(base64) {
    // For faster API calls, we can reduce image quality
    // This creates a smaller base64 string that processes faster
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();
    
    return new Promise((resolve) => {
        img.onload = () => {
            // Resize to max 150px width for absolute minimal processing
            const maxWidth = 150;
            const scale = Math.min(maxWidth / img.width, 1);
            canvas.width = img.width * scale;
            canvas.height = img.height * scale;
            
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            
            // Convert back to base64 with lowest quality for minimal size
            const compressedBase64 = canvas.toDataURL('image/jpeg', 0.2).split(',')[1];
            resolve(compressedBase64);
        };
        img.src = `data:image/jpeg;base64,${base64}`;
    });
}

// ========================================
// Gemini AI Analysis
// ========================================
async function getGeminiAnalysis(imageData) {
    const prompt = `Analyze this selfie photo carefully. Look at facial features to determine face shape. IMPORTANT: For necklines array, select 3 different necklines that complement the face shape: Round face = Deep V, Boat neck, Off-shoulder. Square face = Scoop, Asymmetric, Cowl neck. Heart face = Crew neck, High neck, Bateau. Diamond face = Sweetheart, Halter, Cowl neck. Oblong face = Crew neck, Boat neck, High neck. Oval face = Any 3 from: V-neck, Scoop, Sweetheart, Boat neck, Off-shoulder. Return JSON: {"season":"[actual color season]","undertone":"[cool/warm/neutral]","faceShape":"[Round/Square/Heart/Diamond/Oblong/Oval]","foundation":["#hex1","#hex2","#hex3"],"lipstick":["#hex1","#hex2","#hex3"],"blush":["#hex1","#hex2","#hex3"],"necklines":["[exactly 3 necklines from the list above for this face shape]"],"fashionTips":"[personalized advice]"}`;

    try {
        const response = await fetch(`${CONFIG.GEMINI_FUNCTION_URL}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ imageData })
        });

        if (!response.ok) {
            throw new Error(`Gemini API error: ${response.status}`);
        }

        const data = await response.json();
        console.log('Gemini API Response:', data); // Debug log
        
        // Check if we have candidates
        if (!data.candidates || !data.candidates[0]) {
            throw new Error('No analysis returned from Gemini API');
        }
        
        const candidate = data.candidates[0];
        console.log('Candidate:', candidate); // Debug log
        
        // Check if the response was blocked
        if (candidate.finishReason === 'SAFETY') {
            throw new Error('Content blocked by safety filters. Please try a different photo.');
        }
        
        // Check if response was cut off due to token limit
        if (candidate.finishReason === 'MAX_TOKENS') {
            console.warn('Response was truncated due to token limit');
            // Even if truncated, try to parse what we have
        }
        
        // Check different possible response structures
        let analysisText = null;
        
        if (candidate.content && candidate.content.parts && candidate.content.parts[0]) {
            analysisText = candidate.content.parts[0].text;
            console.log('Found text in candidate.content.parts[0].text');
        } else if (candidate.text) {
            analysisText = candidate.text;
            console.log('Found text in candidate.text');
        } else if (candidate.parts && candidate.parts[0]) {
            analysisText = candidate.parts[0].text;
            console.log('Found text in candidate.parts[0].text');
        } else {
            console.error('Unexpected response structure:', candidate);
            console.error('Content object:', candidate.content);
            console.error('Content keys:', Object.keys(candidate.content || {}));
            
            // Try to extract any text from the content object
            if (candidate.content && typeof candidate.content === 'object') {
                for (const [key, value] of Object.entries(candidate.content)) {
                    console.log(`Content.${key}:`, value);
                }
            }
            
            throw new Error('Invalid response structure from Gemini API');
        }
        
        console.log('Analysis Text:', analysisText); // Debug log
        
        // Clean the response text (remove markdown code blocks if present)
        let cleanText = analysisText.trim();
        if (cleanText.startsWith('```json')) {
            cleanText = cleanText.replace(/^```json\s*/, '').replace(/\s*```$/, '');
        } else if (cleanText.startsWith('```')) {
            cleanText = cleanText.replace(/^```\s*/, '').replace(/\s*```$/, '');
        }
        
        console.log('Cleaned Text:', cleanText); // Debug log
        
        // Parse the JSON response with error handling
        try {
            const aiAnalysis = JSON.parse(cleanText);
            return aiAnalysis;
        } catch (parseError) {
            console.error('JSON Parse Error:', parseError);
            console.error('Raw text:', cleanText);
            
            // Try to fix incomplete JSON (common with truncation)
            try {
                // Add missing closing braces if truncated
                let fixedText = cleanText.trim();
                if (!fixedText.endsWith('}')) {
                    const openBraces = (fixedText.match(/\{/g) || []).length;
                    const closeBraces = (fixedText.match(/\}/g) || []).length;
                    const missingBraces = openBraces - closeBraces;
                    fixedText += '"}' + '}'.repeat(missingBraces - 1);
                }
                
                const aiAnalysis = JSON.parse(fixedText);
                console.log('Fixed JSON successfully');
                return aiAnalysis;
            } catch (fixError) {
                throw new Error('Unable to parse AI response. Please try again with a clearer photo.');
            }
        }

    } catch (error) {
        console.error('Gemini analysis error:', error);
        throw new Error('Failed to get AI analysis. Please try again.');
    }
}

// ========================================
// Event Listeners
// ========================================
function setupEventListeners() {
    // Photo upload
    elements.photoInput.addEventListener('change', handlePhotoUpload);
    
    // Drag and drop
    elements.uploadArea.addEventListener('dragover', handleDragOver);
    elements.uploadArea.addEventListener('drop', handleDrop);
    
    // Buttons
    elements.analyzeBtn.addEventListener('click', analyzePhoto);
    elements.changePhotoBtn.addEventListener('click', resetUpload);
    elements.tryAnotherBtn.addEventListener('click', resetUpload);
}

// ========================================
// Image Upload Handlers
// ========================================
function handlePhotoUpload(event) {
    const file = event.target.files[0];
    if (file) {
        processImageFile(file);
    }
}

function handleDragOver(event) {
    event.preventDefault();
    event.stopPropagation();
}

function handleDrop(event) {
    event.preventDefault();
    event.stopPropagation();
    
    const file = event.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) {
        processImageFile(file);
    }
}

function processImageFile(file) {
    const reader = new FileReader();
    
    reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
            displayImagePreview(img);
            // Store the original file object, not the image
            state.uploadedImage = file;
            state.imageElement = img;
        };
        img.src = e.target.result;
    };
    
    reader.readAsDataURL(file);
}

function displayImagePreview(img) {
    const canvas = elements.imageCanvas;
    const ctx = canvas.getContext('2d');
    
    // Set canvas dimensions
    const maxWidth = 600;
    const scale = maxWidth / img.width;
    canvas.width = img.width * scale;
    canvas.height = img.height * scale;
    
    // Draw image
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    
    // Show preview section
    elements.uploadArea.classList.add('hidden');
    elements.previewSection.classList.remove('hidden');
}

function resetUpload() {
    elements.photoInput.value = '';
    elements.uploadArea.classList.remove('hidden');
    elements.previewSection.classList.add('hidden');
    elements.analysisSection.classList.add('hidden');
    elements.resultsSection.classList.add('hidden');
    state.uploadedImage = null;
    state.analysisData = null;
}

// ========================================
// Face Analysis
// ========================================
async function analyzePhoto() {
    if (!state.uploadedImage || state.isProcessing) return;
    
    state.isProcessing = true;
    
    // Show analysis section
    elements.analysisSection.classList.remove('hidden');
    elements.resultsSection.classList.add('hidden');
    
    try {
        // Step 1: Convert image to base64 for Gemini
        elements.analysisStatus.textContent = 'Preparing image for AI analysis...';
        const imageData = await convertImageToBase64(state.uploadedImage);
        
        // Step 2: Send to Gemini 2.5 for complete analysis
        elements.analysisStatus.textContent = 'Analyzing with Gemini 2.5...';
        const aiAnalysis = await getGeminiAnalysis(imageData);
        
        // Step 3: Display results immediately
        displayResults(aiAnalysis);
        
        // Step 4: Load outfit images in the background (non-blocking)
        loadOutfitInspirationAsync(aiAnalysis);
        
    } catch (error) {
        console.error('Analysis error:', error);
        alert('Analysis failed. Please try again with a different photo.');
    } finally {
        state.isProcessing = false;
    }
}

// Face detection and color analysis now handled by Gemini 2.5

// Color extraction now handled by Gemini 2.5

// Old AI Analysis function replaced by getGeminiAnalysis

// ========================================
// Async Outfit Loading
// ========================================
async function loadOutfitInspirationAsync(analysis) {
    try {
        // Show loading state in outfit gallery
        const gallery = elements.outfitGallery;
        gallery.innerHTML = '<div class="loading-outfits"><p>🔄 Loading recommended looks...</p></div>';
        
        // Fetch outfit images
        await fetchOutfitImages(analysis);
    } catch (error) {
        console.error('Error loading outfit inspiration:', error);
        // Show error state
        const gallery = elements.outfitGallery;
        gallery.innerHTML = '<div class="error-outfits"><p>❌ Unable to load outfit inspiration</p></div>';
    }
}

// ========================================
// Image Fetching (Pexels)
// ========================================

// Fetch images via Netlify serverless function (Pexels proxy)
async function fetchFromPexels(query, perPage = 10) {
    try {
        const response = await fetch(`${CONFIG.PEXELS_FUNCTION_URL}?query=${encodeURIComponent(query)}&per_page=${perPage}`);
        
        if (!response.ok) {
            throw new Error(`Pexels API error: ${response.status}`);
        }
        
        const data = await response.json();
        return data.photos || [];
    } catch (error) {
        console.error('Pexels fetch error:', error);
        return [];
    }
}
async function fetchOutfitImages(analysis) {
    // Fetch multiple types of outfit inspiration based on the analysis
    const searchQueries = generateOutfitQueries(analysis);
    
    try {
        // Fetch images from Pexels
        const allImages = [];
        
        for (const query of searchQueries) {
            const pexelsImages = await fetchFromPexels(query, 5);
            
            const images = pexelsImages.map(photo => ({
                id: photo.id,
                urls: {
                    regular: photo.src.medium,
                    thumb: photo.src.small
                },
                alt_description: photo.alt || query,
                user: { 
                    name: photo.photographer
                }
            }));
            
            allImages.push(...images.slice(0, 2)); // Take 2 images per query
        }
        
        // Shuffle and take up to 6 images
        const shuffled = allImages.sort(() => 0.5 - Math.random());
        renderOutfitGallery(shuffled.slice(0, 6));
        
    } catch (error) {
        console.error('Error fetching outfit images:', error);
        renderOutfitError();
    }
}

function generateOutfitQueries(analysis) {
    const queries = [];
    
    // Focus on very specific clothing + neckline combinations
    analysis.necklines.slice(0, 2).forEach(neckline => {
        // Very specific clothing searches
        queries.push(`women ${neckline} dress fashion model`);
        queries.push(`women ${neckline} blouse professional`);
        queries.push(`women ${neckline} shirt outfit`);
        queries.push(`women ${neckline} top clothing`);
    });
    
    // Add some general fashion searches for variety
    queries.push('women professional outfit fashion');
    queries.push('women business casual clothing');
    queries.push('women elegant dress fashion');
    
    return queries;
}

function getColorName(hex) {
    // Convert hex colors to searchable color names
    const colorMap = {
        '#8b0000': 'burgundy',
        '#dc143c': 'crimson',
        '#b22222': 'fire brick',
        '#ff69b4': 'hot pink',
        '#ff1493': 'deep pink',
        '#ff6347': 'tomato',
        '#000080': 'navy',
        '#4b0082': 'indigo',
        '#800080': 'purple',
        '#228b22': 'forest green',
        '#006400': 'dark green',
        '#b8860b': 'dark goldenrod',
        '#daa520': 'goldenrod',
        '#cd853f': 'peru',
        '#a0522d': 'sienna',
        '#2f4f4f': 'dark slate gray',
        '#696969': 'dim gray',
        '#000000': 'black',
        '#ffffff': 'white'
    };
    
    return colorMap[hex.toLowerCase()] || null;
}


function capitalizeFirst(str) {
    if (!str) return str;
    return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
}

function renderOutfitGallery(images) {
    const gallery = elements.outfitGallery;
    gallery.innerHTML = '';
    
    if (images.length === 0) {
        gallery.innerHTML = '<p style="color: var(--color-gray);">No outfit inspiration found</p>';
        return;
    }
    
    images.forEach(img => {
        const card = document.createElement('div');
        card.className = 'outfit-card';
        card.innerHTML = `
            <img src="${img.urls.regular}" alt="${img.alt_description || 'Outfit inspiration'}">
        `;
        gallery.appendChild(card);
    });
}

// ========================================
// Display Results
// ========================================
function displayResults(analysis) {
    // Hide analysis, show results
    elements.analysisSection.classList.add('hidden');
    elements.resultsSection.classList.remove('hidden');
    
    // Display basic info
    elements.faceShapeResult.textContent = analysis.faceShape;
    elements.seasonResult.textContent = analysis.season;
    elements.undertoneResult.textContent = capitalizeFirst(analysis.undertone);
    
    // Display color palettes
    renderColorSwatches(analysis.foundation, 'foundationPalette');
    renderColorSwatches(analysis.lipstick, 'lipstickPalette');
    renderColorSwatches(analysis.blush, 'blushPalette');
    
    // Display fashion tips
    elements.fashionTips.textContent = analysis.fashionTips;
    
    // Display necklines
    elements.necklinesDisplay.innerHTML = analysis.necklines
        .map(n => `<span class="neckline-tag">${n}</span>`)
        .join('');
    
    // Scroll to results
    elements.resultsSection.scrollIntoView({ behavior: 'smooth' });
}

function renderColorSwatches(colors, containerId) {
    const container = document.getElementById(containerId);
    container.innerHTML = '';
    
    colors.forEach(color => {
        const swatch = document.createElement('div');
        swatch.className = 'color-swatch';
        swatch.style.backgroundColor = color;
        swatch.setAttribute('data-color', color);
        container.appendChild(swatch);
    });
}

// ========================================
// Initialize App on Load
// ========================================
document.addEventListener('DOMContentLoaded', initializeApp);

