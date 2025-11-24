/**
 * DXF file generation for laser cutting
 * Implements basic R12 DXF format with POLYLINE and CIRCLE entities
 */

import { VectorStencil, PhysicalSettings, Point } from '../types';

/**
 * Generates a DXF file from vector stencil
 * @param stencil - Vector stencil with holes and outer frame
 * @param physical - Physical settings
 * @returns DXF file content as string
 */
export function generateDXF(
  stencil: VectorStencil,
  physical: PhysicalSettings
): string {
  const dxf: string[] = [];

  // Header section
  dxf.push('0', 'SECTION');
  dxf.push('2', 'HEADER');
  dxf.push('9', '$ACADVER');
  dxf.push('1', 'AC1009'); // R12 format
  dxf.push('9', '$INSUNITS');
  dxf.push('70', '4'); // Millimeters
  dxf.push('0', 'ENDSEC');

  // Tables section
  dxf.push('0', 'SECTION');
  dxf.push('2', 'TABLES');

  // Layer table
  dxf.push('0', 'TABLE');
  dxf.push('2', 'LAYER');
  dxf.push('70', '3'); // 3 layers

  // Layer: HOLES
  dxf.push('0', 'LAYER');
  dxf.push('2', 'HOLES');
  dxf.push('70', '0');
  dxf.push('62', '1'); // Red color
  dxf.push('6', 'CONTINUOUS');

  // Layer: FRAME
  dxf.push('0', 'LAYER');
  dxf.push('2', 'FRAME');
  dxf.push('70', '0');
  dxf.push('62', '3'); // Green color
  dxf.push('6', 'CONTINUOUS');

  // Layer: INFO
  dxf.push('0', 'LAYER');
  dxf.push('2', 'INFO');
  dxf.push('70', '0');
  dxf.push('62', '7'); // White color
  dxf.push('6', 'CONTINUOUS');

  dxf.push('0', 'ENDTAB');
  dxf.push('0', 'ENDSEC');

  // Entities section
  dxf.push('0', 'SECTION');
  dxf.push('2', 'ENTITIES');

  // Draw outer frame
  dxf.push(...polylineToDXF(stencil.outerFrame.points, 'FRAME'));

  // Draw all holes
  for (const hole of stencil.holes) {
    if ('points' in hole) {
      dxf.push(...polylineToDXF(hole.points, 'HOLES'));
    } else if ('center' in hole && 'radius' in hole) {
      dxf.push(...circleToDXF(hole.center, hole.radius, 'HOLES'));
    }
  }

  // Add info text with cutting parameters
  const infoText = generateInfoText(physical);
  const infoX = physical.targetWidthMM + 10; // Place to the right of the frame
  const infoY = physical.targetHeightMM;
  dxf.push(...textToDXF(infoText, infoX, infoY, 'INFO'));

  dxf.push('0', 'ENDSEC');

  // End of file
  dxf.push('0', 'EOF');

  return dxf.join('\n');
}

/**
 * Converts a polyline to DXF LWPOLYLINE entity
 * @param points - Polygon points
 * @param layer - Layer name
 * @returns DXF lines
 */
function polylineToDXF(points: Point[], layer: string): string[] {
  const dxf: string[] = [];

  dxf.push('0', 'LWPOLYLINE');
  dxf.push('8', layer); // Layer
  dxf.push('90', points.length.toString()); // Number of vertices
  dxf.push('70', '1'); // Closed polyline

  for (const point of points) {
    dxf.push('10', point.x.toFixed(4)); // X coordinate
    dxf.push('20', point.y.toFixed(4)); // Y coordinate
  }

  return dxf;
}

/**
 * Converts a circle to DXF CIRCLE entity
 * @param center - Circle center
 * @param radius - Circle radius
 * @param layer - Layer name
 * @returns DXF lines
 */
function circleToDXF(center: Point, radius: number, layer: string): string[] {
  const dxf: string[] = [];

  dxf.push('0', 'CIRCLE');
  dxf.push('8', layer); // Layer
  dxf.push('10', center.x.toFixed(4)); // Center X
  dxf.push('20', center.y.toFixed(4)); // Center Y
  dxf.push('40', radius.toFixed(4)); // Radius

  return dxf;
}

/**
 * Converts text to DXF TEXT entity
 * @param text - Text content
 * @param x - X position
 * @param y - Y position
 * @param layer - Layer name
 * @returns DXF lines
 */
function textToDXF(text: string, x: number, y: number, layer: string): string[] {
  const dxf: string[] = [];
  const lines = text.split('\n');
  const lineHeight = 3; // 3mm line spacing

  lines.forEach((line, index) => {
    dxf.push('0', 'TEXT');
    dxf.push('8', layer); // Layer
    dxf.push('10', x.toFixed(4)); // X position
    dxf.push('20', (y - index * lineHeight).toFixed(4)); // Y position
    dxf.push('40', '2.5'); // Text height
    dxf.push('1', line); // Text content
  });

  return dxf;
}

/**
 * Generates informational text with material and cutting parameters
 * @param material - Material profile
 * @param physical - Physical settings
 * @returns Formatted info text
 */
function generateInfoText(physical: PhysicalSettings): string {
  const lines: string[] = [];

  lines.push('=== BLEACH STENCIL DXF ===');
  lines.push('Generated with Bleach Stencil DXF Generator');
  lines.push('');
  lines.push('=== DESIGN SPECS ===');
  lines.push(`Size: ${physical.targetWidthMM}x${physical.targetHeightMM}mm`);
  lines.push(`Min Hole: ${physical.minHoleSizeMM}mm`);
  lines.push(`Min Material: ${physical.minMaterialThicknessMM}mm`);
  lines.push('');
  lines.push('Generated with Bleach Stencil DXF');

  return lines.join('\n');
}

/**
 * Downloads DXF content as a file
 * @param dxfContent - DXF file content
 * @param filename - Output filename
 */
export function downloadDXF(dxfContent: string, filename: string = 'stencil.dxf'): void {
  const blob = new Blob([dxfContent], { type: 'application/dxf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Validates DXF generation requirements
 * @param stencil - Vector stencil
 * @returns Validation result
 */
export function validateStencil(stencil: VectorStencil): {
  isValid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (stencil.holes.length === 0) {
    errors.push('No holes found in stencil');
  }

  if (!stencil.outerFrame || stencil.outerFrame.points.length < 3) {
    errors.push('Invalid outer frame');
  }

  return {
    isValid: errors.length === 0,
    errors
  };
}
