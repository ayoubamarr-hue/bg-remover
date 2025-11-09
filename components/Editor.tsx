import React, { useState, useCallback, useRef, useEffect } from 'react';
import * as geminiService from '../services/geminiService';
import ImageDropzone from './ImageDropzone';
import Spinner from './Spinner';
import Toolbar, { Tool } from './Toolbar';

interface HistoryState {
  imageData: string;
}

const dehalo = (ctx: CanvasRenderingContext2D) => {
  if (!ctx.canvas.width || !ctx.canvas.height) return;
  const imageData = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
  const data = imageData.data;
  for (let i = 0; i < data.length; i += 4) {
      const alpha = data[i + 3];
      if (alpha < 255 && alpha > 0) {
          data[i] *= 0.98;
          data[i + 1] *= 0.98;
          data[i + 2] *= 0.98;
      }
  }
  ctx.putImageData(imageData, 0, 0);
};

const Editor: React.FC = () => {
  const [originalFile, setOriginalFile] = useState<File | null>(null);
  const [originalB64, setOriginalB64] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryState[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [prompt, setPrompt] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<string | null>(null);

  // Canvas and Tool State
  const [activeTool, setActiveTool] = useState<Tool>('pan');
  const [brushSize, setBrushSize] = useState(30);
  const [isDrawing, setIsDrawing] = useState(false);
  const [cropRect, setCropRect] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const [isCropping, setIsCropping] = useState(false);
  const [viewTransform, setViewTransform] = useState({ scale: 1, panX: 0, panY: 0 });
  const [isPanning, setIsPanning] = useState(false);
  
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const canvasContainerRef = useRef<HTMLDivElement>(null);
  const originalImageRef = useRef<HTMLImageElement>(null);
  
  const drawImageToCanvas = (image: HTMLImageElement, applyDehalo = false) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    if (canvas && ctx && image.width > 0) {
      canvas.width = image.width;
      canvas.height = image.height;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 0, 0);
      if (applyDehalo) {
        dehalo(ctx);
      }
      return canvas.toDataURL();
    }
    return null;
  };

  const saveToHistory = (imageData: string) => {
    const newHistory = history.slice(0, historyIndex + 1);
    newHistory.push({ imageData });
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
  };

  const updateCanvasWithData = (dataUrl: string) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const img = new Image();
    img.onload = () => {
        canvas.width = img.width;
        canvas.height = img.height;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
        resetViewTransform(img.width, img.height);
    };
    img.src = dataUrl;
  };
  
  const resetViewTransform = (imageWidth?: number, imageHeight?: number) => {
      const canvas = canvasRef.current;
      const container = canvasContainerRef.current;
      if (!container) {
          setViewTransform({ scale: 1, panX: 0, panY: 0 });
          return;
      }
      
      const iw = imageWidth || canvas?.width || container.clientWidth;
      const ih = imageHeight || canvas?.height || container.clientHeight;

      const scale = Math.min(container.clientWidth / iw, container.clientHeight / ih, 1);
      setViewTransform({
          scale,
          panX: (container.clientWidth - iw * scale) / 2,
          panY: (container.clientHeight - ih * scale) / 2
      });
  };

  const resetState = () => {
    setOriginalFile(null);
    setOriginalB64(null);
    setHistory([]);
    setHistoryIndex(-1);
    setPrompt('');
    setIsLoading(false);
    setError(null);
    setAnalysisResult(null);
    setActiveTool('pan');
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if(canvas && ctx) {
        ctx.clearRect(0,0, canvas.width, canvas.height);
        canvas.width = 0;
        canvas.height = 0;
    }
    resetViewTransform();
  };

  const handleImageUpload = useCallback(async (file: File) => {
    resetState();
    setOriginalFile(file);
    setIsLoading(true);
    setError(null);
    setLoadingMessage('Uploading and processing...');

    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = (error) => reject(error);
      });
      
      setOriginalB64(base64);
      const originalImg = new Image();
      originalImg.onload = () => {
        originalImageRef.current = originalImg;
      };
      originalImg.src = base64;

      setLoadingMessage('Removing background...');
      const result = await geminiService.removeBackground(base64, file.type);
      
      const processedImg = new Image();
      processedImg.onload = () => {
        const initialData = drawImageToCanvas(processedImg, true);
        if(initialData) {
            setHistory([{ imageData: initialData }]);
            setHistoryIndex(0);
            updateCanvasWithData(initialData);
        }
      };
      processedImg.src = result;

    } catch (e) {
      setError(e instanceof Error ? e.message : 'An unknown error occurred.');
    } finally {
      setIsLoading(false);
      setLoadingMessage('');
    }
  }, []);

  const handleEdit = async () => {
    const canvas = canvasRef.current;
    if (!canvas || !prompt.trim() || !originalFile) return;

    setIsLoading(true);
    setError(null);
    setLoadingMessage(`Applying edit: "${prompt}"`);

    try {
      const currentImageB64 = canvas.toDataURL();
      const result = await geminiService.editImage(currentImageB64, originalFile.type, prompt);
      
      const img = new Image();
      img.onload = () => {
        const newData = drawImageToCanvas(img);
        if(newData) {
          saveToHistory(newData);
          updateCanvasWithData(newData);
        }
        setPrompt('');
      }
      img.src = result;

    } catch (e) {
      setError(e instanceof Error ? e.message : 'An unknown error occurred.');
    } finally {
      setIsLoading(false);
      setLoadingMessage('');
    }
  };
  
  const handleAnalyze = async () => {
    if(!originalB64 || !originalFile) return;
    setIsLoading(true);
    setError(null);
    setLoadingMessage('Analyzing image...');
    try {
        const result = await geminiService.analyzeImage(originalB64, originalFile.type);
        setAnalysisResult(result);
    } catch (e) {
        setError(e instanceof Error ? e.message : 'An unknown error occurred.');
    } finally {
        setIsLoading(false);
        setLoadingMessage('');
    }
  }

  const handleUndo = () => {
    if (historyIndex > 0) {
      const newIndex = historyIndex - 1;
      setHistoryIndex(newIndex);
      updateCanvasWithData(history[newIndex].imageData);
    }
  };

  const handleRedo = () => {
      if(historyIndex < history.length - 1) {
          const newIndex = historyIndex + 1;
          setHistoryIndex(newIndex);
          updateCanvasWithData(history[newIndex].imageData);
      }
  }

  const handleReset = () => {
    if (history.length > 0) {
      setHistoryIndex(0);
      updateCanvasWithData(history[0].imageData);
    }
  };

  const downloadImage = (dataUrl: string, filename: string) => {
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownload = (format: 'png' | 'jpeg') => {
    const canvas = canvasRef.current;
    if (!canvas || !originalFile) return;
    const filename = `${originalFile.name.split('.')[0]}_edited.${format}`;
    
    if (format === 'png') {
        downloadImage(canvas.toDataURL('image/png'), filename);
    } else {
        const tempCanvas = document.createElement('canvas');
        const tempCtx = tempCanvas.getContext('2d');
        if(!tempCtx) return;
        tempCanvas.width = canvas.width;
        tempCanvas.height = canvas.height;
        tempCtx.fillStyle = '#FFFFFF';
        tempCtx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);
        tempCtx.drawImage(canvas, 0, 0);
        const jpgDataUrl = tempCanvas.toDataURL('image/jpeg');
        downloadImage(jpgDataUrl, filename);
    }
  };
  
  // Canvas Event Handlers
  const getMousePos = (e: React.MouseEvent<HTMLDivElement>) => {
    const canvas = canvasRef.current;
    const container = canvasContainerRef.current;
    if (!canvas || !container) return { x: 0, y: 0 };
    const rect = container.getBoundingClientRect();
    const x = (e.clientX - rect.left - viewTransform.panX) / viewTransform.scale;
    const y = (e.clientY - rect.top - viewTransform.panY) / viewTransform.scale;
    return { x, y };
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const pos = getMousePos(e);
    if (activeTool === 'pan') {
      setIsPanning(true);
    } else {
      setIsDrawing(true);
      if(activeTool === 'crop') {
          setIsCropping(true);
          setCropRect({ x: pos.x, y: pos.y, width: 0, height: 0 });
      } else {
          draw(pos.x, pos.y);
      }
    }
  };
  
  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isPanning) {
      setViewTransform(prev => ({
        ...prev,
        panX: prev.panX + e.movementX,
        panY: prev.panY + e.movementY,
      }));
      return;
    }

    if (!isDrawing) return;
    const pos = getMousePos(e);
     if(activeTool === 'crop' && cropRect) {
        setCropRect({
            ...cropRect,
            width: pos.x - cropRect.x,
            height: pos.y - cropRect.y
        });
    } else {
        draw(pos.x, pos.y);
    }
  };

  const handleMouseUp = () => {
    setIsPanning(false);
    if (!isDrawing) return;
    setIsDrawing(false);
    if(activeTool === 'erase' || activeTool === 'restore') {
      const canvas = canvasRef.current;
      if (canvas) {
        saveToHistory(canvas.toDataURL());
      }
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const ZOOM_SPEED = 0.001;
    const newScale = viewTransform.scale - e.deltaY * ZOOM_SPEED;
    const clampedScale = Math.max(0.1, Math.min(newScale, 10));

    const container = canvasContainerRef.current;
    if(!container) return;
    const rect = container.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const newPanX = mouseX - (mouseX - viewTransform.panX) * (clampedScale / viewTransform.scale);
    const newPanY = mouseY - (mouseY - viewTransform.panY) * (clampedScale / viewTransform.scale);

    setViewTransform({ scale: clampedScale, panX: newPanX, panY: newPanY });
  };


  const draw = (x: number, y: number) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx || activeTool === 'pan' || activeTool === 'crop') return;
  
    ctx.globalCompositeOperation = 'source-over';
    ctx.beginPath();
    ctx.arc(x, y, brushSize / 2, 0, Math.PI * 2);
    
    if (activeTool === 'erase') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fill();
    } else if (activeTool === 'restore' && originalImageRef.current) {
      ctx.save();
      ctx.clip();
      ctx.drawImage(originalImageRef.current, 0, 0, canvas.width, canvas.height);
      ctx.restore();
    }
  };

  const applyCrop = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx || !cropRect || cropRect.width === 0 || cropRect.height === 0) return;

    const { x, y, width, height } = cropRect;
    const imageData = ctx.getImageData(x, y, width, height);

    canvas.width = width;
    canvas.height = height;
    ctx.putImageData(imageData, 0, 0);

    const dataUrl = canvas.toDataURL();
    saveToHistory(dataUrl);
    updateCanvasWithData(dataUrl);
    cancelCrop();
  };

  const cancelCrop = () => {
    setCropRect(null);
    setIsCropping(false);
    setActiveTool('pan');
  };
  
  const handleZoom = (factor: number) => {
    setViewTransform(prev => {
        const newScale = prev.scale * factor;
        const clampedScale = Math.max(0.1, Math.min(newScale, 10));
        return { ...prev, scale: clampedScale };
    });
  }

  // Redraw image from history when it changes (for undo/redo)
  useEffect(() => {
    if (history.length > 0 && historyIndex >= 0) {
      updateCanvasWithData(history[historyIndex].imageData);
    }
  }, [historyIndex]);

  if (!originalFile) {
    return <ImageDropzone onImageUpload={handleImageUpload} />;
  }
  
  return (
    <div className="flex flex-col lg:flex-row gap-8 h-full">
      {isLoading && (
          <div className="fixed inset-0 bg-black/70 flex flex-col items-center justify-center z-50">
              <Spinner />
              <p className="text-white mt-4 text-lg">{loadingMessage}</p>
          </div>
      )}

      {analysisResult && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4" onClick={() => setAnalysisResult(null)}>
            <div className="bg-white dark:bg-gray-800 rounded-lg p-6 max-w-2xl w-full max-h-[80vh] overflow-y-auto shadow-2xl" onClick={(e) => e.stopPropagation()}>
                <h3 className="text-xl font-bold mb-4 text-gray-900 dark:text-white">Image Analysis</h3>
                <p className="text-gray-600 dark:text-gray-300 whitespace-pre-wrap">{analysisResult}</p>
                <button 
                    onClick={() => setAnalysisResult(null)}
                    className="mt-6 bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700 transition-colors w-full">
                    Close
                </button>
            </div>
        </div>
      )}

      {/* Control Panel */}
      <div className="lg:w-1/3 xl:w-1/4 bg-white dark:bg-gray-800 rounded-lg p-6 flex flex-col gap-6 h-fit sticky top-20 shadow-lg">
        <div className="flex flex-col gap-4">
            <h2 className="text-2xl font-bold border-b border-gray-200 dark:border-gray-700 pb-2 text-gray-900 dark:text-white">Edit Image</h2>
            {originalB64 && <img src={originalB64} alt="Original" className="rounded-md object-contain max-h-32" />}
        </div>
        
        <div className="flex flex-col gap-2">
            <label htmlFor="prompt" className="font-semibold text-gray-700 dark:text-gray-300">Edit with a prompt:</label>
            <textarea
                id="prompt"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="e.g., 'add a retro filter'"
                className="bg-gray-100 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md p-2 focus:ring-2 focus:ring-indigo-500 focus:outline-none transition w-full h-24 resize-none text-gray-900 dark:text-white"
            />
            <button onClick={handleEdit} disabled={!prompt.trim()} className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700 disabled:bg-gray-500 disabled:cursor-not-allowed transition-colors w-full">Apply AI Edit</button>
        </div>
        
        <div className="flex flex-wrap gap-2">
            <button onClick={handleUndo} disabled={historyIndex <= 0} className="flex-1 bg-gray-500 text-white px-4 py-2 rounded-md hover:bg-gray-600 dark:bg-gray-600 dark:hover:bg-gray-500 disabled:bg-gray-300 dark:disabled:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors">Undo</button>
            <button onClick={handleRedo} disabled={historyIndex >= history.length - 1} className="flex-1 bg-gray-500 text-white px-4 py-2 rounded-md hover:bg-gray-600 dark:bg-gray-600 dark:hover:bg-gray-500 disabled:bg-gray-300 dark:disabled:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors">Redo</button>
        </div>
        <button onClick={handleReset} disabled={historyIndex <= 0} className="w-full bg-gray-500 text-white px-4 py-2 rounded-md hover:bg-gray-600 dark:bg-gray-600 dark:hover:bg-gray-500 disabled:bg-gray-300 dark:disabled:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors">Reset All</button>

        <div className="border-t border-gray-200 dark:border-gray-700 pt-4 flex flex-col gap-2">
          <button onClick={handleAnalyze} className="w-full bg-teal-600 text-white px-4 py-2 rounded-md hover:bg-teal-700 transition-colors">Analyze Image</button>
          <button onClick={() => handleDownload('png')} className="w-full bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700 transition-colors">Download PNG</button>
          <button onClick={() => handleDownload('jpeg')} className="w-full bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700 transition-colors">Download JPG</button>
        </div>

        <button onClick={resetState} className="w-full text-center text-sm text-gray-500 dark:text-gray-400 hover:text-red-500 transition-colors mt-4">Start Over</button>
      </div>

      {/* Image Display */}
      <div 
        ref={canvasContainerRef}
        className={`lg:w-2/3 xl:w-3/4 flex-grow flex items-center justify-center bg-[url('data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20width=%2220%22%20height=%2220%22%20viewBox=%220%200%2020%2020%22%3E%3Crect%20width=%2220%22%20height=%2220%22%20fill=%22%23F3F4F6%22/%3E%3Crect%20width=%2210%22%20height=%2210%22%20fill=%22%23E5E7EB%22/%3E%3Crect%20x=%2210%22%20y=%2210%22%20width=%2210%22%20height=%2210%22%20fill=%22%23E5E7EB%22/%3E%3C/svg%3E')] dark:bg-[url('data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20width=%2220%22%20height=%2220%22%20viewBox=%220%200%2020%2020%22%3E%3Crect%20width=%2220%22%20height=%2220%22%20fill=%22%231F2937%22/%3E%3Crect%20width=%2210%22%20height=%2210%22%20fill=%22%23374151%22/%3E%3Crect%20x=%2210%22%20y=%2210%22%20width=%2210%22%20height=%2210%22%20fill=%22%23374151%22/%3E%3C/svg%3E')] rounded-lg p-4 min-h-[50vh] lg:min-h-0 relative overflow-hidden ${activeTool === 'pan' ? 'cursor-grab' : 'cursor-crosshair'} ${isPanning ? 'cursor-grabbing' : ''}`}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
      >
          <Toolbar 
            activeTool={activeTool} 
            setActiveTool={setActiveTool}
            brushSize={brushSize}
            setBrushSize={setBrushSize}
            applyCrop={applyCrop}
            cancelCrop={cancelCrop}
            isCropping={isCropping}
            zoomLevel={viewTransform.scale}
            onZoomIn={() => handleZoom(1.25)}
            onZoomOut={() => handleZoom(0.8)}
            onZoomReset={resetViewTransform}
          />
          <canvas
            ref={canvasRef}
            className="absolute top-0 left-0"
            style={{ transform: `translate(${viewTransform.panX}px, ${viewTransform.panY}px) scale(${viewTransform.scale})`, transformOrigin: '0 0' }}
          />
          {error && <div className="absolute bottom-4 right-4 bg-red-500 text-white p-4 rounded-lg">{error}</div>}
      </div>
    </div>
  );
};

export default Editor;