import React, { useState, useEffect } from 'react';
import type { AppView } from './types';
import Header from './components/Header';
import Editor from './components/Editor';
import Generator from './components/Generator';

type Theme = 'light' | 'dark';

const App: React.FC = () => {
  const [view, setView] = useState<AppView>('editor');
  const [theme, setTheme] = useState<Theme>('dark');

  useEffect(() => {
    const savedTheme = localStorage.getItem('theme') as Theme;
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const initialTheme = savedTheme || (prefersDark ? 'dark' : 'light');
    setTheme(initialTheme);
  }, []);

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prevTheme => prevTheme === 'light' ? 'dark' : 'light');
  };

  return (
    <div className="min-h-screen bg-gray-100 dark:bg-gray-900 text-gray-900 dark:text-gray-100 flex flex-col">
      <Header currentView={view} setView={setView} theme={theme} toggleTheme={toggleTheme} />
      <main className="flex-grow container mx-auto p-4 md:p-6">
        {view === 'editor' && <Editor />}
        {view === 'generator' && <Generator />}
      </main>
      <footer className="text-center p-4 text-xs text-gray-500 dark:text-gray-400">
        <p>Powered by Google Gemini and Imagen</p>
      </footer>
    </div>
  );
};

export default App;