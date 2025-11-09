import React, { useState, useEffect } from 'react';
import * as geminiService from '../services/geminiService';
import Spinner from './Spinner';

const loadingMessages = [
    "Warming up the AI's imagination...",
    "Mixing digital paints...",
    "Consulting the muses of generation...",
    "Translating your words into pixels...",
    "Adding the final artistic touches...",
];

const Generator: React.FC = () => {
    const [prompt, setPrompt] = useState('');
    const [generatedImage, setGeneratedImage] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [currentLoadingMessage, setCurrentLoadingMessage] = useState(loadingMessages[0]);

    useEffect(() => {
        let interval: number;
        if (isLoading) {
            interval = window.setInterval(() => {
                setCurrentLoadingMessage(prev => {
                    const currentIndex = loadingMessages.indexOf(prev);
                    const nextIndex = (currentIndex + 1) % loadingMessages.length;
                    return loadingMessages[nextIndex];
                });
            }, 2500);
        }
        return () => clearInterval(interval);
    }, [isLoading]);

    const handleGenerate = async () => {
        if (!prompt.trim()) return;
        setIsLoading(true);
        setError(null);
        setGeneratedImage(null);
        
        try {
            const result = await geminiService.generateImage(prompt);
            setGeneratedImage(result);
        } catch (e) {
            setError(e instanceof Error ? e.message : 'An unknown error occurred.');
        } finally {
            setIsLoading(false);
        }
    };
    
    const handleDownload = () => {
        if (!generatedImage) return;
        const link = document.createElement('a');
        link.href = generatedImage;
        const filename = prompt.substring(0, 30).replace(/\s/g, '_') || 'generated_image';
        link.download = `${filename}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    return (
        <div className="flex flex-col items-center gap-6">
            <div className="w-full max-w-2xl text-center">
                <h2 className="text-3xl font-bold mb-2 text-gray-900 dark:text-white">Image Generator</h2>
                <p className="text-gray-500 dark:text-gray-400">Describe the image you want to create. Be as specific as you like.</p>
            </div>
            
            <div className="w-full max-w-2xl bg-white dark:bg-gray-800 p-4 rounded-lg shadow-lg flex flex-col gap-4">
                <textarea
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="e.g., A photorealistic image of a cat wearing a tiny wizard hat"
                    className="bg-gray-100 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md p-3 focus:ring-2 focus:ring-indigo-500 focus:outline-none transition w-full h-28 resize-none text-lg text-gray-900 dark:text-white"
                    disabled={isLoading}
                />
                <button 
                    onClick={handleGenerate} 
                    disabled={isLoading || !prompt.trim()}
                    className="bg-indigo-600 text-white px-6 py-3 text-lg font-semibold rounded-md hover:bg-indigo-700 disabled:bg-gray-500 disabled:cursor-not-allowed transition-all duration-200 w-full"
                >
                    {isLoading ? 'Generating...' : 'Generate Image'}
                </button>
            </div>

            {error && (
                <div className="bg-red-100 dark:bg-red-900/50 border border-red-300 dark:border-red-700 text-red-700 dark:text-red-300 p-4 rounded-lg w-full max-w-2xl">
                    <p className="font-bold">Error:</p>
                    <p>{error}</p>
                </div>
            )}
            
            {isLoading && (
                <div className="w-full max-w-2xl flex flex-col items-center justify-center gap-4 p-8 bg-gray-100 dark:bg-gray-800/50 rounded-lg">
                    <Spinner />
                    <p className="text-gray-600 dark:text-gray-300 text-lg">{currentLoadingMessage}</p>
                </div>
            )}

            {generatedImage && !isLoading && (
                 <div className="w-full max-w-2xl flex flex-col items-center gap-4">
                    <div className="bg-gray-200 dark:bg-black/20 p-2 rounded-lg">
                        <img src={generatedImage} alt="Generated" className="rounded-md max-w-full h-auto" />
                    </div>
                    <button 
                        onClick={handleDownload}
                        className="bg-green-600 text-white px-6 py-2 rounded-md hover:bg-green-700 transition-colors"
                    >
                        Download Image
                    </button>
                </div>
            )}
        </div>
    );
};

export default Generator;