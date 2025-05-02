document.addEventListener('DOMContentLoaded', () => {
    const imageUpload = document.getElementById('imageUpload');
    const uploadBtn = document.getElementById('uploadBtn');
    const originalImage = document.getElementById('originalImage');
    const generatedImage = document.getElementById('generatedImage');
    const firstAnalysis = document.getElementById('firstAnalysis');
    const secondAnalysis = document.getElementById('secondAnalysis');
    const combinedPrompt = document.getElementById('combinedPrompt');
    const loadingIndicator = document.getElementById('loadingIndicator');
    const resultsContainer = document.getElementById('resultsContainer');
    const statusElement = document.getElementById('status');

    uploadBtn.addEventListener('click', () => {
        imageUpload.click();
    });

    imageUpload.addEventListener('change', async (event) => {
        if (event.target.files && event.target.files[0]) {
            const file = event.target.files[0];
            
            // Show loading indicator
            loadingIndicator.classList.remove('hidden');
            statusElement.textContent = "Uploading image...";
            resultsContainer.classList.add('hidden');
            
            // Read the image file and convert to data URL
            const reader = new FileReader();
            reader.onload = async (e) => {
                const imageDataUrl = e.target.result;
                originalImage.src = imageDataUrl;
                
                try {
                    // First analysis
                    statusElement.textContent = "Performing first analysis...";
                    const firstResult = await analyzeImageWithRetry(imageDataUrl, "Analyze this image in extreme detail. Focus on colors, objects, composition, lighting, textures, and any notable elements.");
                    firstAnalysis.textContent = firstResult;
                    
                    // Second analysis
                    statusElement.textContent = "Performing second analysis...";
                    const secondResult = await analyzeImageWithRetry(imageDataUrl, "Describe this image as if you were trying to get someone to recreate it exactly. Include all visual details, artistic style, perspective, and technical aspects.");
                    secondAnalysis.textContent = secondResult;
                    
                    // Combine the analyses into a detailed prompt
                    statusElement.textContent = "Creating combined prompt...";
                    const detailedPrompt = await combineAnalysesWithRetry(firstResult, secondResult);
                    combinedPrompt.textContent = detailedPrompt;
                    
                    // Generate new image based on the detailed prompt
                    statusElement.textContent = "Generating new image...";
                    const generatedImageUrl = await generateImageWithRetry(detailedPrompt);
                    generatedImage.src = generatedImageUrl;
                    
                    // Show results
                    loadingIndicator.classList.add('hidden');
                    resultsContainer.classList.remove('hidden');
                    statusElement.textContent = "Complete! View the analysis and recreation below.";
                    
                } catch (error) {
                    console.error("Error processing image:", error);
                    statusElement.textContent = "Error: " + error.message;
                    loadingIndicator.classList.add('hidden');
                }
            };
            reader.readAsDataURL(file);
        }
    });

    // Function to wait for a specified duration
    function wait(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    // Function to analyze the image using LLM with retry
    async function analyzeImageWithRetry(imageDataUrl, promptText, maxRetries = 3) {
        let retries = 0;
        
        while (retries <= maxRetries) {
            try {
                return await analyzeImage(imageDataUrl, promptText);
            } catch (error) {
                retries++;
                console.log(`Analysis attempt ${retries} failed. ${retries <= maxRetries ? "Retrying in 3 seconds..." : "Max retries reached."}`);
                
                if (retries > maxRetries) {
                    throw error;
                }
                
                statusElement.textContent = `Error analyzing image. Retrying in 3 seconds... (Attempt ${retries}/${maxRetries})`;
                
                // Wait 3 seconds before retrying
                await wait(3000);
                statusElement.textContent = `Retrying analysis... (Attempt ${retries}/${maxRetries})`;
            }
        }
    }

    // Original analyzeImage function
    async function analyzeImage(imageDataUrl, promptText) {
        try {
            const completion = await websim.chat.completions.create({
                messages: [
                    {
                        role: "user",
                        content: [
                            {
                                type: "text",
                                text: promptText
                            },
                            {
                                type: "image_url",
                                image_url: { url: imageDataUrl }
                            }
                        ]
                    }
                ]
            });
            return completion.content;
        } catch (error) {
            console.error("Error analyzing image:", error);
            throw new Error("Failed to analyze the image");
        }
    }

    // Function to combine the analyses with retry
    async function combineAnalysesWithRetry(firstAnalysis, secondAnalysis, maxRetries = 3) {
        let retries = 0;
        
        while (retries <= maxRetries) {
            try {
                return await combineAnalyses(firstAnalysis, secondAnalysis);
            } catch (error) {
                retries++;
                console.log(`Combine attempt ${retries} failed. ${retries <= maxRetries ? "Retrying in 3 seconds..." : "Max retries reached."}`);
                
                if (retries > maxRetries) {
                    throw error;
                }
                
                statusElement.textContent = `Error combining analyses. Retrying in 3 seconds... (Attempt ${retries}/${maxRetries})`;
                
                // Wait 3 seconds before retrying
                await wait(3000);
                statusElement.textContent = `Retrying combination... (Attempt ${retries}/${maxRetries})`;
            }
        }
    }

    // Original combineAnalyses function
    async function combineAnalyses(firstAnalysis, secondAnalysis) {
        try {
            const completion = await websim.chat.completions.create({
                messages: [
                    {
                        role: "system",
                        content: "You are an expert at creating detailed image generation prompts that will accurately recreate images."
                    },
                    {
                        role: "user",
                        content: `I have two analyses of an image that I want to recreate as accurately as possible. 
                        
First analysis: ${firstAnalysis}

Second analysis: ${secondAnalysis}

Based on these two descriptions, create a single, highly detailed prompt that would help an AI image generator recreate this image as accurately as possible. Focus on composition, colors, lighting, style, subjects, and any notable details. The prompt should be comprehensive but clear.`
                    }
                ]
            });
            return completion.content;
        } catch (error) {
            console.error("Error combining analyses:", error);
            throw new Error("Failed to create combined prompt");
        }
    }

    // Function to generate image with retry
    async function generateImageWithRetry(prompt, maxRetries = 3) {
        let retries = 0;
        
        while (retries <= maxRetries) {
            try {
                return await generateImage(prompt);
            } catch (error) {
                retries++;
                console.log(`Generation attempt ${retries} failed. ${retries <= maxRetries ? "Retrying in 3 seconds..." : "Max retries reached."}`);
                
                if (retries > maxRetries) {
                    throw error;
                }
                
                statusElement.textContent = `Error generating image. Retrying in 3 seconds... (Attempt ${retries}/${maxRetries})`;
                
                // Wait 3 seconds before retrying
                await wait(3000);
                statusElement.textContent = `Retrying image generation... (Attempt ${retries}/${maxRetries})`;
            }
        }
    }

    // Original generateImage function
    async function generateImage(prompt) {
        try {
            const result = await websim.imageGen({
                prompt: prompt,
                aspect_ratio: "1:1"
            });
            return result.url;
        } catch (error) {
            console.error("Error generating image:", error);
            throw new Error("Failed to generate new image");
        }
    }
});