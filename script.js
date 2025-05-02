document.addEventListener('DOMContentLoaded', () => {
    // Original elements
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
    
    // Updated screen capture elements
    const captureIntervalInput = document.getElementById('captureInterval');
    const recorderStatus = document.getElementById('recorderStatus');
    const capturePreview = document.getElementById('capturePreview');
    const previewContainer = document.getElementById('previewContainer');
    const captureLoadingIndicator = document.getElementById('captureLoadingIndicator');
    const captureItems = document.getElementById('captureItems');
    
    // New separate buttons for screen capture
    const startScreenCaptureBtn = document.getElementById('startScreenCaptureBtn');
    const startPeriodicCaptureBtn = document.getElementById('startPeriodicCaptureBtn');
    const stopPeriodicCaptureBtn = document.getElementById('stopPeriodicCaptureBtn');
    
    // View toggle buttons
    const viewAllSimpleBtn = document.getElementById('viewAllSimple');
    const viewAllDetailedBtn = document.getElementById('viewAllDetailed');
    
    // Image modal elements
    const imageModal = document.getElementById('imageModal');
    const modalImage = document.getElementById('modalImage');
    const modalCaption = document.getElementById('modalCaption');
    const modalClose = document.querySelector('.modal-close');
    
    // Crop region elements
    const cropToggle = document.getElementById('cropToggle');
    const cropSettings = document.getElementById('cropSettings');
    const cropX = document.getElementById('cropX');
    const cropY = document.getElementById('cropY');
    const cropWidth = document.getElementById('cropWidth');
    const cropHeight = document.getElementById('cropHeight');
    const cropPreviewContainer = document.getElementById('cropPreviewContainer');
    const fullScreenPreview = document.getElementById('fullScreenPreview');
    const cropOverlay = document.getElementById('cropOverlay');
    const cropHandles = document.querySelectorAll('.crop-handle');
    const cropArea = document.getElementById('cropArea');
    
    // Hide the original start/stop buttons
    if (document.getElementById('startCaptureBtn')) document.getElementById('startCaptureBtn').style.display = 'none';
    if (document.getElementById('stopCaptureBtn')) document.getElementById('stopCaptureBtn').style.display = 'none';
    
    // Global view state
    let currentViewMode = 'simple'; // 'simple' or 'detailed'
    let isCropEnabled = false;
    let videoElement = null;
    let mediaStream = null;
    let captureInterval = null;
    let streamDimensions = { width: 0, height: 0 };
    let isDragging = false;
    let isResizing = false;
    let currentHandle = null;
    let startX = 0;
    let startY = 0;
    let currentCrop = {
        x: 0,
        y: 0,
        width: 400,
        height: 300
    };
    let isCapturing = false;
    let cropPreviewImg = null; // Will hold a preview of the cropped region
    let lastCaptureTime = 0;
    
    // Set up crop toggle
    cropToggle.addEventListener('change', () => {
        isCropEnabled = cropToggle.checked;
        if (isCropEnabled) {
            cropSettings.classList.remove('hidden');
            if (mediaStream) {
                cropPreviewContainer.classList.remove('hidden');
                updateCropPreview();
            }
        } else {
            cropSettings.classList.add('hidden');
            cropPreviewContainer.classList.add('hidden');
        }
    });
    
    // Initialize screen capture (getting permissions and setting up preview)
    async function initializeScreenCapture() {
        try {
            // Request screen capture permission
            mediaStream = await navigator.mediaDevices.getDisplayMedia({
                video: { 
                    cursor: "always"
                },
                audio: false
            });
            
            // Show preview of what's being captured
            const videoTrack = mediaStream.getVideoTracks()[0];
            const videoSettings = videoTrack.getSettings();
            
            // Store the dimensions of the stream
            streamDimensions = {
                width: videoSettings.width || 1280,
                height: videoSettings.height || 720
            };
            
            // Initialize crop values based on stream dimensions if not set yet
            const defaultCropWidth = Math.min(400, streamDimensions.width);
            const defaultCropHeight = Math.min(300, streamDimensions.height);
            
            // Center the crop region by default
            cropX.value = Math.floor((streamDimensions.width - defaultCropWidth) / 2);
            cropY.value = Math.floor((streamDimensions.height - defaultCropHeight) / 2);
            cropWidth.value = defaultCropWidth;
            cropHeight.value = defaultCropHeight;
            
            // Update current crop values from input fields
            currentCrop.x = parseInt(cropX.value) || 0;
            currentCrop.y = parseInt(cropY.value) || 0;
            currentCrop.width = parseInt(cropWidth.value) || defaultCropWidth;
            currentCrop.height = parseInt(cropHeight.value) || defaultCropHeight;
            
            // Create a video element to grab frames
            videoElement = document.createElement('video');
            videoElement.srcObject = mediaStream;
            videoElement.muted = true;
            
            // Wait for the video to load metadata
            await new Promise(resolve => {
                videoElement.onloadedmetadata = () => {
                    videoElement.play();
                    resolve();
                };
            });
            
            // Add a real-time cropped preview
            if (!cropPreviewImg) {
                cropPreviewImg = document.createElement('img');
                cropPreviewImg.className = 'crop-preview-cropped';
                cropPreviewImg.style.maxWidth = '100%';
                cropPreviewImg.style.maxHeight = '200px';
                cropPreviewImg.style.border = '1px solid #ccc';
                cropPreviewImg.style.margin = '15px 0';
                cropPreviewImg.alt = 'Cropped Region Preview';
                
                // Create label for the cropped preview
                const cropPreviewLabel = document.createElement('h4');
                cropPreviewLabel.className = 'crop-preview-label';
                cropPreviewLabel.textContent = 'Cropped Region Preview';
                
                // Add to crop preview container
                if (document.getElementById('cropSettings')) {
                    document.getElementById('cropSettings').appendChild(cropPreviewLabel);
                    document.getElementById('cropSettings').appendChild(cropPreviewImg);
                }
            }
            
            // Update UI
            previewContainer.classList.remove('hidden');
            recorderStatus.textContent = `Screen selected. Ready to start periodic capture.`;
            
            // Take a single screenshot for preview
            await updateFullScreenPreview(true);
            
            // If crop is enabled, show the crop preview
            if (isCropEnabled) {
                cropPreviewContainer.classList.remove('hidden');
                
                // Ensure crop overlay is visible and positioned correctly
                updateCropOverlayPosition();
                updateCroppedRegionPreview();
            }
            
            // Enable the start capture button
            startPeriodicCaptureBtn.classList.remove('btn-disabled');
            
            // Handle the stream ending (user cancels sharing)
            mediaStream.getVideoTracks()[0].addEventListener('ended', () => {
                cleanupCapture();
            });
            
        } catch (error) {
            console.error("Error initializing screen capture:", error);
            recorderStatus.textContent = "Error: " + error.message;
        }
    }
    
    // Update input fields when crop changes via drag
    function updateCropInputs() {
        cropX.value = Math.round(currentCrop.x);
        cropY.value = Math.round(currentCrop.y);
        cropWidth.value = Math.round(currentCrop.width);
        cropHeight.value = Math.round(currentCrop.height);
    }
    
    // Improved full screen preview update with more reliable timing
    function updateFullScreenPreview(updateCropped = false) {
        if (!mediaStream || !videoElement) return;
        
        const canvas = document.createElement('canvas');
        canvas.width = streamDimensions.width;
        canvas.height = streamDimensions.height;
        const ctx = canvas.getContext('2d');
        
        try {
            ctx.drawImage(videoElement, 0, 0, canvas.width, canvas.height);
            const newImageUrl = canvas.toDataURL('image/png');
            fullScreenPreview.src = newImageUrl;
            
            // Also update the cropped region preview if requested
            if (updateCropped && isCropEnabled) {
                updateCroppedRegionPreview();
            }
        } catch (err) {
            console.error("Error drawing to canvas:", err);
        }
        
        // Update crop overlay when image loads to ensure correct positioning
        fullScreenPreview.onload = () => {
            updateCropOverlayPosition();
            // Also update cropped preview to keep them in sync
            if (isCropEnabled) {
                updateCroppedRegionPreview();
            }
        };
        
        if (mediaStream) {
            // Update less frequently to reduce CPU usage
            const now = Date.now();
            if (now - lastCaptureTime > 250 || updateCropped) { // Update at most every 250ms
                if (isCropEnabled) {
                    updateCroppedRegionPreview();
                }
                lastCaptureTime = now;
            }
            
            // Use requestAnimationFrame for smoother updates
            requestAnimationFrame(() => {
                if (mediaStream) {
                    updateFullScreenPreview();
                }
            });
        }
    }
    
    // Completely rewritten crop overlay positioning function for better accuracy
    function updateCropOverlayPosition() {
        if (!cropOverlay || !fullScreenPreview || !fullScreenPreview.complete) return;
        
        // Get the current crop values
        currentCrop.x = parseInt(cropX.value) || 0;
        currentCrop.y = parseInt(cropY.value) || 0;
        currentCrop.width = parseInt(cropWidth.value) || 400;
        currentCrop.height = parseInt(cropHeight.value) || 300;
        
        // Constrain crop region to prevent negative values or exceeding stream dimensions
        currentCrop.x = Math.max(0, Math.min(currentCrop.x, streamDimensions.width - 50));
        currentCrop.y = Math.max(0, Math.min(currentCrop.y, streamDimensions.height - 50));
        currentCrop.width = Math.max(50, Math.min(currentCrop.width, streamDimensions.width - currentCrop.x));
        currentCrop.height = Math.max(50, Math.min(currentCrop.height, streamDimensions.height - currentCrop.y));
        
        // Get the actual displayed size of the preview image
        const previewRect = fullScreenPreview.getBoundingClientRect();
        const displayedWidth = previewRect.width;
        const displayedHeight = previewRect.height;
        
        // Calculate proper scale factors (accounting for aspect ratio)
        const scaleX = displayedWidth / streamDimensions.width;
        const scaleY = displayedHeight / streamDimensions.height;
        
        // Apply position to overlay with calculated scale factors
        cropOverlay.style.left = `${currentCrop.x * scaleX}px`;
        cropOverlay.style.top = `${currentCrop.y * scaleY}px`;
        cropOverlay.style.width = `${currentCrop.width * scaleX}px`;
        cropOverlay.style.height = `${currentCrop.height * scaleY}px`;
        
        // Update the input fields to reflect any constraints applied
        updateCropInputs();
    }
    
    // Simplified crop preview update
    function updateCropPreview() {
        if (!mediaStream || !isCropEnabled) return;
        updateCropOverlayPosition();
        updateCroppedRegionPreview();
    }
    
    // Completely rewritten cropped region preview function for better accuracy
    function updateCroppedRegionPreview() {
        if (!videoElement || !isCropEnabled || !cropPreviewImg) return;
        
        // Get current crop coordinates directly from input fields for consistency
        const x = parseInt(cropX.value) || 0;
        const y = parseInt(cropY.value) || 0;
        const width = parseInt(cropWidth.value) || 400;
        const height = parseInt(cropHeight.value) || 300;
        
        // Create a canvas that matches the exact crop dimensions
        const cropCanvas = document.createElement('canvas');
        cropCanvas.width = width;
        cropCanvas.height = height;
        const ctx = cropCanvas.getContext('2d');
        
        try {
            // Draw only the cropped region to the canvas
            ctx.drawImage(
                videoElement,
                x, y, width, height,     // Source coordinates and dimensions
                0, 0, width, height      // Destination coordinates and dimensions
            );
            
            // Update the preview image with the new cropped data
            cropPreviewImg.src = cropCanvas.toDataURL('image/png');
        } catch (err) {
            console.error("Error creating crop preview:", err);
            // Show error placeholder
            cropPreviewImg.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgZmlsbD0iI2YwZjBmMCIvPjx0ZXh0IHg9IjUwJSIgeT0iNTAlIiBmb250LWZhbWlseT0iQXJpYWwiIGZvbnQtc2l6ZT0iMTQiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGFsaWdubWVudC1iYXNlbGluZT0ibWlkZGxlIiBmaWxsPSIjNjY2Ij5FcnJvciAtIEludmFsaWQgQ3JvcDwvdGV4dD48L3N2Zz4=';
        }
    }
    
    // Update input fields when they change manually
    [cropX, cropY, cropWidth, cropHeight].forEach(input => {
        input.addEventListener('input', () => {
            // Validate input values to prevent errors
            let val = parseInt(input.value);
            if (isNaN(val)) {
                val = input.id === 'cropWidth' || input.id === 'cropHeight' ? 100 : 0;
                input.value = val;
            }
            
            // Update the visual components
            updateCropOverlayPosition();
            updateCroppedRegionPreview();
        });
    });
    
    // Improved drag handling with better coordinate mapping
    function onDrag(e) {
        if (!isDragging) return;
        
        // Prevent text selection during drag
        e.preventDefault();
        
        // Get the actual displayed dimensions of the preview image
        const previewRect = fullScreenPreview.getBoundingClientRect();
        const displayedWidth = previewRect.width;
        const displayedHeight = previewRect.height;
        
        // Calculate scale factors based on the actual displayed dimensions
        const scaleX = streamDimensions.width / displayedWidth;
        const scaleY = streamDimensions.height / displayedHeight;
        
        // Calculate how far we've moved in screen pixels
        const deltaX = e.clientX - startX;
        const deltaY = e.clientY - startY;
        
        // Convert to original coordinates (accounting for scale)
        const realDeltaX = deltaX * scaleX;
        const realDeltaY = deltaY * scaleY;
        
        // Update starting point for next move event
        startX = e.clientX;
        startY = e.clientY;
        
        // Calculate new position
        let newX = currentCrop.x + realDeltaX;
        let newY = currentCrop.y + realDeltaY;
        
        // Constrain within the bounds of the stream
        newX = Math.max(0, Math.min(newX, streamDimensions.width - currentCrop.width));
        newY = Math.max(0, Math.min(newY, streamDimensions.height - currentCrop.height));
        
        // Update crop coordinates
        currentCrop.x = newX;
        currentCrop.y = newY;
        
        // Update UI
        updateCropInputs();
        updateCropOverlayPosition();
        updateCroppedRegionPreview();
    }
    
    // Improved resize handling with better coordinate mapping
    function onResize(e) {
        if (!isResizing) return;
        
        // Prevent text selection during resize
        e.preventDefault();
        
        // Get the actual displayed dimensions of the preview image
        const previewRect = fullScreenPreview.getBoundingClientRect();
        const displayedWidth = previewRect.width;
        const displayedHeight = previewRect.height;
        
        // Calculate scale factors based on the actual displayed dimensions
        const scaleX = streamDimensions.width / displayedWidth;
        const scaleY = streamDimensions.height / displayedHeight;
        
        // Calculate how far we've moved in screen pixels
        const deltaX = e.clientX - startX;
        const deltaY = e.clientY - startY;
        
        // Convert to original coordinates (accounting for scale)
        const realDeltaX = deltaX * scaleX;
        const realDeltaY = deltaY * scaleY;
        
        // Update starting point for next move event
        startX = e.clientX;
        startY = e.clientY;
        
        // Store original values to check for constraints
        const originalX = currentCrop.x;
        const originalY = currentCrop.y;
        const originalWidth = currentCrop.width;
        const originalHeight = currentCrop.height;
        
        // Update crop dimensions based on which handle is being dragged
        switch (currentHandle) {
            case 'tl': // top-left
                currentCrop.x += realDeltaX;
                currentCrop.y += realDeltaY;
                currentCrop.width -= realDeltaX;
                currentCrop.height -= realDeltaY;
                break;
            case 'tr': // top-right
                currentCrop.y += realDeltaY;
                currentCrop.width += realDeltaX;
                currentCrop.height -= realDeltaY;
                break;
            case 'bl': // bottom-left
                currentCrop.x += realDeltaX;
                currentCrop.width -= realDeltaX;
                currentCrop.height += realDeltaY;
                break;
            case 'br': // bottom-right
                currentCrop.width += realDeltaX;
                currentCrop.height += realDeltaY;
                break;
            case 'tc': // top-center
                currentCrop.y += realDeltaY;
                currentCrop.height -= realDeltaY;
                break;
            case 'rc': // right-center
                currentCrop.width += realDeltaX;
                break;
            case 'bc': // bottom-center
                currentCrop.height += realDeltaY;
                break;
            case 'lc': // left-center
                currentCrop.x += realDeltaX;
                currentCrop.width -= realDeltaX;
                break;
        }
        
        // Enforce minimum dimensions (50px)
        const MIN_DIMENSION = 50;
        
        if (currentCrop.width < MIN_DIMENSION) {
            // Adjust width and x position based on which handle was used
            if (['tl', 'bl', 'lc'].includes(currentHandle)) {
                currentCrop.x = originalX + (originalWidth - MIN_DIMENSION);
            }
            currentCrop.width = MIN_DIMENSION;
        }
        
        if (currentCrop.height < MIN_DIMENSION) {
            // Adjust height and y position based on which handle was used
            if (['tl', 'tr', 'tc'].includes(currentHandle)) {
                currentCrop.y = originalY + (originalHeight - MIN_DIMENSION);
            }
            currentCrop.height = MIN_DIMENSION;
        }
        
        // Constrain within stream bounds
        if (currentCrop.x < 0) {
            if (['tl', 'bl', 'lc'].includes(currentHandle)) {
                currentCrop.width += currentCrop.x; // Reduce width by how much we're out of bounds
            }
            currentCrop.x = 0;
        }
        
        if (currentCrop.y < 0) {
            if (['tl', 'tr', 'tc'].includes(currentHandle)) {
                currentCrop.height += currentCrop.y; // Reduce height by how much we're out of bounds
            }
            currentCrop.y = 0;
        }
        
        // Prevent exceeding right edge
        if (currentCrop.x + currentCrop.width > streamDimensions.width) {
            if (['tr', 'br', 'rc'].includes(currentHandle)) {
                currentCrop.width = streamDimensions.width - currentCrop.x;
            } else {
                // For left handles, adjust x and maintain width if possible
                const maxX = streamDimensions.width - MIN_DIMENSION;
                currentCrop.x = Math.min(maxX, currentCrop.x);
                currentCrop.width = Math.min(streamDimensions.width - currentCrop.x, currentCrop.width);
            }
        }
        
        // Prevent exceeding bottom edge
        if (currentCrop.y + currentCrop.height > streamDimensions.height) {
            if (['bl', 'br', 'bc'].includes(currentHandle)) {
                currentCrop.height = streamDimensions.height - currentCrop.y;
            } else {
                // For top handles, adjust y and maintain height if possible
                const maxY = streamDimensions.height - MIN_DIMENSION;
                currentCrop.y = Math.min(maxY, currentCrop.y);
                currentCrop.height = Math.min(streamDimensions.height - currentCrop.y, currentCrop.height);
            }
        }
        
        // Update UI
        updateCropInputs();
        updateCropOverlayPosition();
        
        // Real-time update of the cropped region preview
        updateCroppedRegionPreview();
    }
    
    // Make crop overlay draggable with better event handling
    cropArea.addEventListener('mousedown', startDrag);
    
    // Add touch support for mobile devices
    cropArea.addEventListener('touchstart', handleTouchStart);
    
    // Make crop handles for resizing with better event handling
    cropHandles.forEach(handle => {
        handle.addEventListener('mousedown', startResize);
        handle.addEventListener('touchstart', handleTouchStartResize);
    });
    
    // Add touch event handler for drag
    function handleTouchStart(e) {
        if (!isCropEnabled) return;
        e.preventDefault(); // Prevent scrolling
        
        const touch = e.touches[0];
        
        isDragging = true;
        isResizing = false;
        
        // Remember where we started
        startX = touch.clientX;
        startY = touch.clientY;
        
        // Add document-level event listeners
        document.addEventListener('touchmove', handleTouchMove);
        document.addEventListener('touchend', handleTouchEnd);
    }
    
    // Add touch event handler for resize
    function handleTouchStartResize(e) {
        if (!isCropEnabled) return;
        e.preventDefault(); // Prevent scrolling
        
        const touch = e.touches[0];
        
        isResizing = true;
        isDragging = false;
        
        // Get which handle is being used
        currentHandle = e.target.getAttribute('data-handle');
        
        // Remember where we started
        startX = touch.clientX;
        startY = touch.clientY;
        
        // Add document-level event listeners
        document.addEventListener('touchmove', handleTouchMove);
        document.addEventListener('touchend', handleTouchEnd);
    }
    
    // Handle touch move for both drag and resize
    function handleTouchMove(e) {
        if (!isDragging && !isResizing) return;
        e.preventDefault(); // Prevent scrolling
        
        const touch = e.touches[0];
        
        if (isDragging) {
            // Create a simulated mouse event for the drag handler
            const simulatedEvent = {
                clientX: touch.clientX,
                clientY: touch.clientY,
                preventDefault: () => {}
            };
            onDrag(simulatedEvent);
        } else if (isResizing) {
            // Create a simulated mouse event for the resize handler
            const simulatedEvent = {
                clientX: touch.clientX,
                clientY: touch.clientY,
                preventDefault: () => {}
            };
            onResize(simulatedEvent);
        }
    }
    
    // Handle touch end for both drag and resize
    function handleTouchEnd() {
        if (isDragging) {
            stopDrag();
        } else if (isResizing) {
            stopResize();
        }
        
        document.removeEventListener('touchmove', handleTouchMove);
        document.removeEventListener('touchend', handleTouchEnd);
    }
    
    function startDrag(e) {
        if (!isCropEnabled) return;
        e.preventDefault();
        e.stopPropagation();
        
        isDragging = true;
        isResizing = false;
        
        // Remember where we started
        startX = e.clientX;
        startY = e.clientY;
        
        // Add document-level event listeners
        document.addEventListener('mousemove', onDrag);
        document.addEventListener('mouseup', stopDrag);
    }
    
    function startResize(e) {
        if (!isCropEnabled) return;
        e.preventDefault();
        e.stopPropagation();
        
        isResizing = true;
        isDragging = false;
        
        // Get which handle is being used
        currentHandle = e.target.getAttribute('data-handle');
        
        // Remember where we started
        startX = e.clientX;
        startY = e.clientY;
        
        // Add document-level event listeners
        document.addEventListener('mousemove', onResize);
        document.addEventListener('mouseup', stopResize);
    }
    
    function stopDrag() {
        if (!isDragging) return;
        
        isDragging = false;
        document.removeEventListener('mousemove', onDrag);
        document.removeEventListener('mouseup', stopDrag);
        
        // Final update of the crop preview
        updateCroppedRegionPreview();
    }
    
    function stopResize() {
        if (!isResizing) return;
        
        isResizing = false;
        currentHandle = null;
        document.removeEventListener('mousemove', onResize);
        document.removeEventListener('mouseup', stopResize);
        
        // Final update of the crop preview
        updateCroppedRegionPreview();
    }
    
    // Separate screen capture and periodic capture functionality
    startScreenCaptureBtn.addEventListener('click', async () => {
        await initializeScreenCapture();
    });
    
    startPeriodicCaptureBtn.addEventListener('click', () => {
        if (startPeriodicCaptureBtn.classList.contains('btn-disabled')) return;
        
        startCapture();
        startPeriodicCaptureBtn.classList.add('hidden');
        stopPeriodicCaptureBtn.classList.remove('hidden');
    });
    
    stopPeriodicCaptureBtn.addEventListener('click', () => {
        stopCapture();
        stopPeriodicCaptureBtn.classList.add('hidden');
        startPeriodicCaptureBtn.classList.remove('hidden');
    });
    
    // Start periodic capture
    function startCapture() {
        try {
            const intervalSeconds = parseInt(captureIntervalInput.value);
            if (isNaN(intervalSeconds) || intervalSeconds < 5) {
                recorderStatus.textContent = "Please set an interval of at least 5 seconds.";
                return;
            }
            
            isCapturing = true;
            // Immediately grab the first frame
            captureAndProcessFrame();
            
            // Set up interval for periodic captures
            captureInterval = setInterval(() => {
                if (isCapturing) {
                    captureAndProcessFrame();
                }
            }, intervalSeconds * 1000);
            
            recorderStatus.textContent = `Capturing every ${intervalSeconds} seconds. Started at ${new Date().toLocaleTimeString()}`;
            
        } catch (error) {
            console.error("Error starting periodic capture:", error);
            recorderStatus.textContent = "Error: " + error.message;
        }
    }
    
    // Stop capture function
    function stopCapture() {
        isCapturing = false;
        
        if (captureInterval) {
            clearInterval(captureInterval);
            captureInterval = null;
        }
        
        recorderStatus.textContent = `Capture stopped at ${new Date().toLocaleTimeString()}`;
    }
    
    // Complete cleanup of capture resources
    function cleanupCapture() {
        stopCapture();
        
        if (mediaStream) {
            mediaStream.getTracks().forEach(track => track.stop());
            mediaStream = null;
        }
        
        cropPreviewContainer.classList.add('hidden');
        videoElement = null;
        
        // Reset UI
        startPeriodicCaptureBtn.classList.add('btn-disabled');
        startPeriodicCaptureBtn.classList.remove('hidden');
        stopPeriodicCaptureBtn.classList.add('hidden');
        
        recorderStatus.textContent = 'Screen capture ended.';
    }
    
    // Fixed capture and process frame function - with properly working crop logic
    async function captureAndProcessFrame() {
        try {
            if (!videoElement || !mediaStream) {
                recorderStatus.textContent = "Error: Video stream not available";
                return;
            }
            
            captureCount++;
            recorderStatus.textContent = `Taking screenshot ${captureCount}...`;
            
            // Create canvas with the appropriate dimensions
            const canvas = document.createElement('canvas');
            
            // If crop is enabled, only capture the crop region
            let imageDataUrl;
            let cropInfo = null;
            
            if (isCropEnabled) {
                // Get crop values from the input fields directly to ensure accuracy
                const x = parseInt(cropX.value) || 0;
                const y = parseInt(cropY.value) || 0;
                const width = parseInt(cropWidth.value) || 400;
                const height = parseInt(cropHeight.value) || 300;
                
                // Store crop info for display
                cropInfo = { x, y, width, height };
                
                // Ensure crop dimensions are valid
                if (width <= 0 || height <= 0 || 
                    x < 0 || y < 0 || 
                    x + width > streamDimensions.width || 
                    y + height > streamDimensions.height) {
                    
                    recorderStatus.textContent = `Error: Invalid crop region. Capture ${captureCount} skipped.`;
                    return;
                }
                
                // Set canvas to exactly match the cropped dimensions
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                
                try {
                    // Draw the cropped region directly from the video element with proper dimensions
                    ctx.drawImage(
                        videoElement,
                        x, y, width, height,  // Source coordinates and dimensions
                        0, 0, width, height   // Destination coordinates and dimensions
                    );
                    imageDataUrl = canvas.toDataURL('image/png');
                } catch (err) {
                    console.error("Error drawing cropped image:", err);
                    recorderStatus.textContent = `Error capturing cropped region: ${err.message}`;
                    return;
                }
            } else {
                // Capture the full screen
                canvas.width = streamDimensions.width;
                canvas.height = streamDimensions.height;
                
                const ctx = canvas.getContext('2d');
                ctx.drawImage(videoElement, 0, 0, canvas.width, canvas.height);
                
                imageDataUrl = canvas.toDataURL('image/png');
            }
            
            // Update preview
            capturePreview.src = imageDataUrl;
            previewContainer.classList.remove('hidden');
            
            // Process the captured image
            captureLoadingIndicator.classList.remove('hidden');
            
            // Create elements for this capture
            const captureItem = document.createElement('div');
            captureItem.className = 'capture-item';
            
            const captureTimestamp = new Date().toLocaleTimeString();
            
            // Create header element - always visible
            const headerEl = document.createElement('div');
            headerEl.className = 'capture-header';
            
            // Add crop info to header if applicable
            let cropInfoText = '';
            if (cropInfo) {
                cropInfoText = ` (Cropped: ${cropInfo.x},${cropInfo.y} ${cropInfo.width}x${cropInfo.height})`;
            }
            
            headerEl.innerHTML = `
                <div class="capture-time">Capture ${captureCount} - ${captureTimestamp}${cropInfoText}</div>
                <div class="header-actions">
                    <button class="view-toggle-btn item-view-toggle ${currentViewMode === 'simple' ? 'active' : ''}" data-view="simple">Simple</button>
                    <button class="view-toggle-btn item-view-toggle ${currentViewMode === 'detailed' ? 'active' : ''}" data-view="detailed">Detailed</button>
                </div>
            `;
            
            // Create content container
            const contentEl = document.createElement('div');
            contentEl.className = 'capture-content';
            
            const imagesContainer = document.createElement('div');
            imagesContainer.className = 'image-container';
            
            const originalBox = document.createElement('div');
            originalBox.className = 'image-box';
            const originalTitle = document.createElement('h4');
            originalTitle.textContent = 'Original Capture';
            const originalImg = document.createElement('img');
            originalImg.src = imageDataUrl;
            originalImg.alt = `Original Capture ${captureCount}`;
            originalImg.className = 'zoomable-image';
            originalBox.appendChild(originalTitle);
            originalBox.appendChild(originalImg);
            
            const generatedBox = document.createElement('div');
            generatedBox.className = 'image-box';
            const generatedTitle = document.createElement('h4');
            generatedTitle.textContent = 'AI Recreation';
            const generatedImg = document.createElement('img');
            generatedImg.alt = `AI Generated Image ${captureCount}`;
            generatedImg.className = 'zoomable-image';
            generatedImg.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgZmlsbD0iI2YwZjBmMCIvPjx0ZXh0IHg9IjUwJSIgeT0iNTAlIiBmb250LWZhbWlseT0iQXJpYWwiIGZvbnQtc2l6ZT0iMTQiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGFsaWdubWVudC1iYXNlbGluZT0ibWlkZGxlIiBmaWxsPSIjNjY2Ij5Qcm9jZXNzaW5nLi4uPC90ZXh0Pjwvc3ZnPg==';
            generatedBox.appendChild(generatedTitle);
            generatedBox.appendChild(generatedImg);
            
            imagesContainer.appendChild(originalBox);
            imagesContainer.appendChild(generatedBox);
            
            const analysisSection = document.createElement('div');
            analysisSection.className = 'analysis-section';
            if (currentViewMode === 'simple') {
                analysisSection.classList.add('hidden');
            }
            analysisSection.innerHTML = '<div class="spinner"></div><h4>Processing...</h4>';
            
            contentEl.appendChild(imagesContainer);
            contentEl.appendChild(analysisSection);
            
            captureItem.appendChild(headerEl);
            captureItem.appendChild(contentEl);
            
            // Add to history (insert at beginning)
            if (captureItems.firstChild) {
                captureItems.insertBefore(captureItem, captureItems.firstChild);
            } else {
                captureItems.appendChild(captureItem);
            }
            
            // Add toggle functionality to this item
            const simpleBtn = captureItem.querySelector('[data-view="simple"]');
            const detailedBtn = captureItem.querySelector('[data-view="detailed"]');
            
            simpleBtn.addEventListener('click', () => {
                simpleBtn.classList.add('active');
                detailedBtn.classList.remove('active');
                analysisSection.classList.add('hidden');
            });
            
            detailedBtn.addEventListener('click', () => {
                simpleBtn.classList.remove('active');
                detailedBtn.classList.add('active');
                analysisSection.classList.remove('hidden');
            });
            
            // Add click functionality to the header to toggle content
            headerEl.addEventListener('click', (e) => {
                // Don't toggle if clicking on the buttons
                if (e.target.tagName === 'BUTTON') return;
                
                const isVisible = contentEl.style.display !== 'none';
                contentEl.style.display = isVisible ? 'none' : 'block';
            });
            
            // Process image through AI pipeline
            const statusIndicator = document.createElement('p');
            statusIndicator.textContent = "Processing...";
            analysisSection.appendChild(statusIndicator);
            
            try {
                // First analysis
                statusIndicator.textContent = "Analyzing image...";
                const firstResult = await analyzeImageWithRetry(imageDataUrl, "Analyze this image in extreme detail. Focus on colors, objects, composition, lighting, textures, and any notable elements.");
                
                // Second analysis
                const secondResult = await analyzeImageWithRetry(imageDataUrl, "Describe this image as if you were trying to get someone to recreate it exactly. Include all visual details, artistic style, perspective, and technical aspects.");
                
                // Combine the analyses into a detailed prompt
                statusIndicator.textContent = "Creating combined prompt...";
                const detailedPrompt = await combineAnalysesWithRetry(firstResult, secondResult);
                
                // Generate new image based on the detailed prompt
                statusIndicator.textContent = "Generating new image...";
                const generatedImageUrl = await generateImageWithRetry(detailedPrompt);
                
                // Update the capture item with results
                generatedImg.src = generatedImageUrl;
                
                analysisSection.innerHTML = `
                    <h4>First Analysis:</h4>
                    <p>${firstResult}</p>
                    <h4>Second Analysis:</h4>
                    <p>${secondResult}</p>
                    <h4>Combined Recreation Prompt:</h4>
                    <p>${detailedPrompt}</p>
                `;
                
                recorderStatus.textContent = `Successfully processed capture ${captureCount}. Next capture in ${captureIntervalInput.value} seconds.`;
                
            } catch (error) {
                console.error("Error processing captured frame:", error);
                analysisSection.innerHTML = `<h4>Error:</h4><p>${error.message}</p>`;
                recorderStatus.textContent = `Error processing capture ${captureCount}: ${error.message}`;
            }
            
            captureLoadingIndicator.classList.add('hidden');
            
        } catch (error) {
            console.error("Error capturing screen:", error);
            recorderStatus.textContent = "Error capturing screen: " + error.message;
            captureLoadingIndicator.classList.add('hidden');
        }
    }
    
    // Common image processing function for both upload and capture
    async function processImage(imageDataUrl, elements) {
        try {
            // First analysis
            elements.statusElement.textContent = "Performing first analysis...";
            const firstResult = await analyzeImageWithRetry(imageDataUrl, "Analyze this image in extreme detail. Focus on colors, objects, composition, lighting, textures, and any notable elements.");
            elements.firstAnalysisElement.textContent = firstResult;
            
            // Second analysis
            elements.statusElement.textContent = "Performing second analysis...";
            const secondResult = await analyzeImageWithRetry(imageDataUrl, "Describe this image as if you were trying to get someone to recreate it exactly. Include all visual details, artistic style, perspective, and technical aspects.");
            elements.secondAnalysisElement.textContent = secondResult;
            
            // Combine the analyses into a detailed prompt
            elements.statusElement.textContent = "Creating combined prompt...";
            const detailedPrompt = await combineAnalysesWithRetry(firstResult, secondResult);
            elements.combinedPromptElement.textContent = detailedPrompt;
            
            // Generate new image based on the detailed prompt
            elements.statusElement.textContent = "Generating new image...";
            const generatedImageUrl = await generateImageWithRetry(detailedPrompt);
            elements.generatedImageElement.src = generatedImageUrl;
            
            // Show results
            elements.loadingIndicator.classList.add('hidden');
            elements.resultsContainer.classList.remove('hidden');
            elements.statusElement.textContent = "Complete! View the analysis and recreation below.";
            
            return {
                firstAnalysis: firstResult,
                secondAnalysis: secondResult,
                combinedPrompt: detailedPrompt,
                generatedImageUrl: generatedImageUrl
            };
        } catch (error) {
            throw error;
        }
    }
    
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
                
                // Wait 3 seconds before retrying
                await wait(3000);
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
                
                // Wait 3 seconds before retrying
                await wait(3000);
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
                
                // Wait 3 seconds before retrying
                await wait(3000);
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
    
    // Set up event listeners for view toggle buttons
    viewAllSimpleBtn.addEventListener('click', () => {
        setViewMode('simple');
        viewAllSimpleBtn.classList.add('active');
        viewAllDetailedBtn.classList.remove('active');
    });
    
    viewAllDetailedBtn.addEventListener('click', () => {
        setViewMode('detailed');
        viewAllDetailedBtn.classList.add('active');
        viewAllSimpleBtn.classList.remove('active');
    });
    
    // Function to set view mode for all captures
    function setViewMode(mode) {
        currentViewMode = mode;
        document.querySelectorAll('.capture-item').forEach(item => {
            const headerEl = item.querySelector('.capture-header');
            const contentEl = item.querySelector('.capture-content');
            const analysisEl = item.querySelector('.analysis-section');
            
            if (mode === 'simple') {
                // In simple mode, show just the header and images, hide analysis
                if (analysisEl) analysisEl.classList.add('hidden');
                
                // Make sure the content is visible
                contentEl.style.display = 'block';
                
                // Update any individual toggle buttons
                const toggleBtns = item.querySelectorAll('.item-view-toggle');
                toggleBtns.forEach(btn => {
                    if (btn.dataset.view === 'simple') {
                        btn.classList.add('active');
                    } else {
                        btn.classList.remove('active');
                    }
                });
            } else {
                // In detailed mode, show everything
                if (analysisEl) analysisEl.classList.remove('hidden');
                
                // Update any individual toggle buttons
                const toggleBtns = item.querySelectorAll('.item-view-toggle');
                toggleBtns.forEach(btn => {
                    if (btn.dataset.view === 'detailed') {
                        btn.classList.add('active');
                    } else {
                        btn.classList.remove('active');
                    }
                });
            }
        });
    }
    
    // Image modal functions
    function openModal(imgSrc, caption) {
        modalImage.src = imgSrc;
        modalCaption.textContent = caption || '';
        imageModal.style.display = 'flex';
    }
    
    function closeModal() {
        imageModal.style.display = 'none';
    }
    
    // Close modal when clicking the X
    modalClose.addEventListener('click', closeModal);
    
    // Close modal when clicking outside the image
    imageModal.addEventListener('click', (e) => {
        if (e.target === imageModal) {
            closeModal();
        }
    });
    
    // Set up click listeners for all zoomable images
    document.addEventListener('click', (e) => {
        if (e.target.classList.contains('zoomable-image')) {
            const caption = e.target.alt || 'Image';
            openModal(e.target.src, caption);
        }
    });
    
    // Tab navigation
    const tabs = document.querySelectorAll('.tab');
    const tabContents = document.querySelectorAll('.tab-content');
    
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const tabId = tab.getAttribute('data-tab');
            
            // Update active tab
            tabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            
            // Show corresponding content
            tabContents.forEach(content => content.classList.remove('active'));
            document.getElementById(`${tabId}Tab`).classList.add('active');
        });
    });
    
    // Original image upload functionality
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
                originalImage.classList.add('zoomable-image');
                
                try {
                    await processImage(imageDataUrl, {
                        statusElement,
                        firstAnalysisElement: firstAnalysis,
                        secondAnalysisElement: secondAnalysis,
                        combinedPromptElement: combinedPrompt,
                        generatedImageElement: generatedImage,
                        loadingIndicator,
                        resultsContainer
                    });
                    
                    // Ensure the generated image is zoomable
                    generatedImage.classList.add('zoomable-image');
                } catch (error) {
                    console.error("Error processing image:", error);
                    statusElement.textContent = "Error: " + error.message;
                    loadingIndicator.classList.add('hidden');
                }
            };
            reader.readAsDataURL(file);
        }
    });
});