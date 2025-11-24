# Bleach Stencil DXF Generator

A browser-based tool that converts images into laser-cuttable bleach stencil patterns and exports them as DXF files.

## Features

- **100% Client-Side Processing** - All image processing happens in your browser. Your images never leave your computer.
- **Smart Halftone Generation** - Converts images to single-color stencil patterns using customizable halftone algorithms
- **Connectivity Enforcement** - Automatically adds bridges to ensure the stencil remains a single connected piece
- **Physical Dimension Control** - Set exact sizes in millimeters for your laser cutter
- **DXF Export** - Generates standard DXF files compatible with most laser cutters and CNC machines
- **Material Profile Management** - Store and reuse cutting parameters for different materials

## How It Works

The application processes images through several stages:

1. **Upload** - Load your image (PNG, JPG, etc.)
2. **Crop & Size** - Set physical dimensions and feature constraints
3. **Halftone** - Configure pattern style and preview the result
4. **Material** - Input material type and laser cutting parameters
5. **Preview & Export** - Review the final vectorized stencil and download the DXF file

## Getting Started

### Prerequisites

- Node.js v20.19+ or v22.12+
- Modern web browser with WebAssembly support

### Installation

```bash
npm install
```

### Development

```bash
npm run dev
```

Open your browser to `http://localhost:5173`

### Build for Production

```bash
npm run build
```

The built files will be in the `dist/` directory, which can be deployed to any static hosting service (GitHub Pages, Netlify, etc.).

## Usage Tips

### Choosing Settings

- **Grid Resolution**: Higher values (200-400) = more detail but smaller, more fragile holes
- **Minimum Hole Size**: Match to your laser's minimum reliable cut size (typically 2-5mm)
- **Minimum Material Thickness**: Prevent tearing by setting appropriate spacing (typically 1.5-3mm)
- **Gamma Correction**: Adjust brightness mapping for better tonal range

### Material Recommendations

- **Mylar (0.2-0.3mm)**: Best for fine detail, durable, reusable
- **Cardstock (1-2mm)**: Good for single use, easier to cut
- **Acetate**: Similar to Mylar but may be less durable

### Best Practices

1. Use high-contrast images for best results
2. Start with lower grid resolution (100-150) for structural testing
3. Always test cut on scrap material first
4. Keep stencil designs bold and simple for durability

## Technical Architecture

### Stack

- **Frontend**: React 19 with TypeScript
- **Build Tool**: Vite
- **Styling**: Tailwind CSS
- **Processing**: Client-side only (no backend required)

### Key Algorithms

- **Halftone Generation**: Grid-based pattern mapping with configurable hole sizes
- **Connectivity Analysis**: Flood-fill algorithm to detect disconnected regions
- **Bridge Generation**: Bresenham line algorithm for adding structural connections
- **Vectorization**: Marching squares for contour tracing
- **Polygon Simplification**: Ramer-Douglas-Peucker algorithm
- **DXF Export**: Custom R12 DXF writer

### Project Structure

```
src/
├── components/      # Reusable UI components
├── context/         # React Context for state management
├── screens/         # Main application screens
├── types/           # TypeScript type definitions
├── utils/           # Core processing utilities
│   ├── conversions.ts      # Unit conversion utilities
│   ├── imageProcessing.ts  # Image manipulation functions
│   ├── halftone.ts         # Halftone pattern generation
│   ├── connectivity.ts     # Mesh connectivity analysis
│   ├── vectorization.ts    # Raster-to-vector conversion
│   └── dxf.ts             # DXF file generation
└── workers/         # Web Workers for heavy computation
```

## Safety & Disclaimers

**IMPORTANT**: This tool provides cutting parameters as reference only. Always:
- Test settings on scrap material first
- Verify your laser cutter's specifications
- Follow your machine's safety guidelines
- Supervise all cutting operations

The application does not validate safety or optimal parameters for your specific equipment.

## Contributing

This project was generated according to detailed specifications in `instructions.xml`. When contributing:

1. Maintain TypeScript strict mode compliance
2. Keep all processing client-side
3. Follow the established architecture patterns
4. Test with various image types and sizes

## License

ISC

## Acknowledgments

Built with Claude Code following the specifications in `instructions.xml`.
