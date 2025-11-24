import { AppProvider, useApp } from './context/AppContext';
import { Layout } from './components/Layout';
import { UploadScreen } from './screens/UploadScreen';
import { CropAndSizeScreen } from './screens/CropAndSizeScreen';
import { HalftoneSettingsScreen } from './screens/HalftoneSettingsScreen';
import { PreviewAndExportScreen } from './screens/PreviewAndExportScreen';

function AppContent() {
  const { state } = useApp();

  const renderScreen = () => {
    switch (state.currentScreen) {
      case 'upload':
        return <UploadScreen />;
      case 'crop':
        return <CropAndSizeScreen />;
      case 'halftone':
        return <HalftoneSettingsScreen />;
      case 'preview':
        return <PreviewAndExportScreen />;
      default:
        return <UploadScreen />;
    }
  };

  // All screens use the layout with navigation for consistency
  return <Layout>{renderScreen()}</Layout>;
}

function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}

export default App;
