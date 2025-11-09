import React from 'react';
import { Icon, CropIcon, EraserIcon, BrushIcon, MoveIcon, ZoomInIcon, ZoomOutIcon, ViewIcon } from './icons';

export type Tool = 'pan' | 'erase' | 'restore' | 'crop';

interface ToolbarProps {
  activeTool: Tool;
  setActiveTool: (tool: Tool) => void;
  brushSize: number;
  setBrushSize: (size: number) => void;
  applyCrop: () => void;
  cancelCrop: () => void;
  isCropping: boolean;
  zoomLevel: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomReset: () => void;
}

const ToolButton: React.FC<{
  label: string;
  isActive?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}> = ({ label, isActive = false, onClick, children }) => (
  <button
    onClick={onClick}
    title={label}
    className={`p-3 rounded-lg transition-colors ${
      isActive ? 'bg-indigo-600 text-white' : 'bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600'
    }`}
  >
    <Icon className="w-5 h-5">{children}</Icon>
  </button>
);

const Toolbar: React.FC<ToolbarProps> = ({
  activeTool,
  setActiveTool,
  brushSize,
  setBrushSize,
  applyCrop,
  cancelCrop,
  isCropping,
  zoomLevel,
  onZoomIn,
  onZoomOut,
  onZoomReset,
}) => {
  return (
    <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm rounded-xl p-2 flex items-center gap-2 shadow-lg z-20">
      <ToolButton label="Pan" isActive={activeTool === 'pan'} onClick={() => setActiveTool('pan')}>
          <MoveIcon />
      </ToolButton>
      <ToolButton label="Erase" isActive={activeTool === 'erase'} onClick={() => setActiveTool('erase')}>
          <EraserIcon />
      </ToolButton>
      <ToolButton label="Restore" isActive={activeTool === 'restore'} onClick={() => setActiveTool('restore')}>
          <BrushIcon />
      </ToolButton>
      <ToolButton label="Crop" isActive={activeTool === 'crop'} onClick={() => setActiveTool('crop')}>
          <CropIcon />
      </ToolButton>
      
      <div className="w-px h-6 bg-gray-300 dark:bg-gray-600 mx-1"></div>

      <ToolButton label="Zoom In" onClick={onZoomIn}><ZoomInIcon /></ToolButton>
      <ToolButton label="Zoom Out" onClick={onZoomOut}><ZoomOutIcon /></ToolButton>
      <ToolButton label="Reset View" onClick={onZoomReset}><ViewIcon /></ToolButton>
      <div className="text-xs font-semibold text-gray-700 dark:text-gray-200 w-12 text-center">{Math.round(zoomLevel * 100)}%</div>


      {(activeTool === 'erase' || activeTool === 'restore') && (
        <div className="flex items-center gap-2 bg-gray-200/50 dark:bg-gray-700/50 p-2 rounded-lg ml-2">
          <label htmlFor="brush-size" className="text-xs text-gray-600 dark:text-gray-300">Brush</label>
          <input
            id="brush-size"
            type="range"
            min="5"
            max="100"
            value={brushSize}
            onChange={(e) => setBrushSize(Number(e.target.value))}
            className="w-24"
          />
        </div>
      )}

      {isCropping && activeTool === 'crop' && (
        <div className="flex items-center gap-2 ml-2">
            <button onClick={applyCrop} className="px-3 py-2 text-sm bg-green-600 hover:bg-green-700 rounded-md text-white transition-colors">Apply</button>
            <button onClick={cancelCrop} className="px-3 py-2 text-sm bg-red-600 hover:bg-red-700 rounded-md text-white transition-colors">Cancel</button>
        </div>
      )}
    </div>
  );
};

export default Toolbar;