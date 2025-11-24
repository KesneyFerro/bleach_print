/**
 * App-wide state management using React Context
 */

import { createContext, useContext, useState, ReactNode } from 'react';
import type { AppState, ImageState, PhysicalSettings, HalftoneSettings, RasterProcessingState, VectorStencil } from '../types';

interface AppContextType {
  state: AppState;
  updateImageState: (imageState: Partial<ImageState>) => void;
  updatePhysicalSettings: (settings: Partial<PhysicalSettings>) => void;
  updateHalftoneSettings: (settings: Partial<HalftoneSettings>) => void;
  updateRasterState: (rasterState: Partial<RasterProcessingState>) => void;
  setVectorStencil: (stencil: VectorStencil | null) => void;
  setCurrentScreen: (screen: AppState['currentScreen']) => void;
  resetState: () => void;
}

const defaultImageState: ImageState = {
  originalImageBlob: null,
  originalWidthPx: 0,
  originalHeightPx: 0,
  cropRegion: { x: 0, y: 0, width: 0, height: 0 },
  aspectRatio: 1,
  transform: {
    x: 0,
    y: 0,
    width: 200,
    height: 200,
    rotation: 0,
    flipX: false,
    flipY: false
  }
};

const defaultPhysicalSettings: PhysicalSettings = {
  targetWidthMM: 200,
  targetHeightMM: 200,
  minHoleSizeMM: 0.1,
  minMaterialThicknessMM: 1.5
};

const defaultHalftoneSettings: HalftoneSettings = {
  mode: 'luminosityGrid',
  gridResolution: 150,
  gammaCorrection: 1.8,
  invert: false,
  enableGrouping: false,
  groupingThreshold: 0.1,
  cellGapPercent: 5
};

const defaultRasterState: RasterProcessingState = {
  grayscaleBuffer: null,
  normalizedBrightness: null,
  binaryMask: null
};

const defaultAppState: AppState = {
  currentScreen: 'upload',
  imageState: defaultImageState,
  physicalSettings: defaultPhysicalSettings,
  halftoneSettings: defaultHalftoneSettings,
  rasterState: defaultRasterState,
  vectorStencil: null
};

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(defaultAppState);

  const updateImageState = (imageState: Partial<ImageState>) => {
    setState(prev => ({
      ...prev,
      imageState: { ...prev.imageState, ...imageState }
    }));
  };

  const updatePhysicalSettings = (settings: Partial<PhysicalSettings>) => {
    setState(prev => ({
      ...prev,
      physicalSettings: { ...prev.physicalSettings, ...settings }
    }));
  };

  const updateHalftoneSettings = (settings: Partial<HalftoneSettings>) => {
    setState(prev => ({
      ...prev,
      halftoneSettings: { ...prev.halftoneSettings, ...settings }
    }));
  };

  const updateRasterState = (rasterState: Partial<RasterProcessingState>) => {
    setState(prev => ({
      ...prev,
      rasterState: { ...prev.rasterState, ...rasterState }
    }));
  };

  const setVectorStencil = (stencil: VectorStencil | null) => {
    setState(prev => ({
      ...prev,
      vectorStencil: stencil
    }));
  };

  const setCurrentScreen = (screen: AppState['currentScreen']) => {
    setState(prev => ({
      ...prev,
      currentScreen: screen
    }));
  };

  const resetState = () => {
    setState(defaultAppState);
  };

  return (
    <AppContext.Provider
      value={{
        state,
        updateImageState,
        updatePhysicalSettings,
        updateHalftoneSettings,
        updateRasterState,
        setVectorStencil,
        setCurrentScreen,
        resetState
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within AppProvider');
  }
  return context;
}
