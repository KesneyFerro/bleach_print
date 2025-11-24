"""
Halftone Image Processor

This script converts grayscale images to black and white using halftone dotting.
The halftone effect simulates varying tones through dots of different sizes.
"""

import cv2
import numpy as np
from pathlib import Path
import argparse


def apply_halftone(image_path, output_path=None, dot_size=2, threshold_method='adaptive'):
    """
    Convert a grayscale image to halftone black and white.
    
    Args:
        image_path (str): Path to input grayscale image
        output_path (str): Path to save output image (optional)
        dot_size (int): Size of halftone dots in pixels
        threshold_method (str): 'adaptive', 'otsu', or 'fixed'
    
    Returns:
        numpy.ndarray: Halftone processed image
    """
    
    # Load image
    img = cv2.imread(str(image_path), cv2.IMREAD_GRAYSCALE)
    
    if img is None:
        raise FileNotFoundError(f"Image not found: {image_path}")
    
    print(f"Loaded image: {image_path}")
    print(f"Image shape: {img.shape}")
    
    # Apply Gaussian blur to reduce noise
    blurred = cv2.GaussianBlur(img, (5, 5), 0)
    
    # Create halftone effect by processing in tiles
    height, width = blurred.shape
    halftone_img = np.ones((height, width), dtype=np.uint8) * 255  # White background
    
    # Process image in blocks
    for y in range(0, height, dot_size):
        for x in range(0, width, dot_size):
            # Get the block
            block = blurred[y:min(y + dot_size, height), x:min(x + dot_size, width)]
            
            # Calculate average intensity in block
            avg_intensity = np.mean(block)
            
            # Map intensity to dot size - use a more aggressive scaling
            # Lower intensity (darker) = larger dot
            # For darker pixels, draw larger dots
            max_radius = max(dot_size, dot_size * 2)  # Increase max radius
            dot_radius = int((255 - avg_intensity) / 255 * max_radius)
            
            if dot_radius > 0:
                # Draw circle at center of block
                center_y = min(y + dot_size // 2, height - 1)
                center_x = min(x + dot_size // 2, width - 1)
                
                cv2.circle(halftone_img, (center_x, center_y), dot_radius, 0, -1)
    
    # No threshold needed - we have pure black dots on white background
    final_img = halftone_img
    
    # Save output if path provided
    if output_path:
        cv2.imwrite(str(output_path), final_img)
        print(f"Saved output: {output_path}")
    
    return final_img


def apply_halftone_dithering(image_path, output_path=None, angle=45, frequency=10):
    """
    Alternative halftone method using line-based dithering pattern.
    Creates a more traditional newspaper halftone look.
    
    Args:
        image_path (str): Path to input grayscale image
        output_path (str): Path to save output image (optional)
        angle (float): Angle of halftone lines in degrees
        frequency (int): Frequency of halftone pattern
    
    Returns:
        numpy.ndarray: Halftone processed image
    """
    
    # Load image
    img = cv2.imread(str(image_path), cv2.IMREAD_GRAYSCALE)
    
    if img is None:
        raise FileNotFoundError(f"Image not found: {image_path}")
    
    print(f"Loaded image: {image_path}")
    print(f"Image shape: {img.shape}")
    
    height, width = img.shape
    halftone_img = np.ones((height, width), dtype=np.uint8) * 255
    
    # Create halftone pattern
    for y in range(height):
        for x in range(width):
            # Get pixel intensity
            intensity = img[y, x]
            
            # Calculate dot size based on intensity and position
            # Create pattern using sine wave for halftone effect
            pattern_value = (np.sin((x * np.cos(np.radians(angle)) + 
                                     y * np.sin(np.radians(angle))) * 
                                    np.pi / frequency) + 1) / 2
            
            # Combine intensity with pattern
            threshold = pattern_value * 255
            
            if intensity < threshold:
                halftone_img[y, x] = 0  # Black
            else:
                halftone_img[y, x] = 255  # White
    
    # Save output if path provided
    if output_path:
        cv2.imwrite(str(output_path), halftone_img)
        print(f"Saved output: {output_path}")
    
    return halftone_img


def create_sample_image(output_path='sample_grayscale.png'):
    """
    Create a sample grayscale gradient image for testing.
    
    Args:
        output_path (str): Path to save sample image
    """
    # Create gradient image
    img = np.zeros((256, 256), dtype=np.uint8)
    for i in range(256):
        img[i, :] = i
    
    cv2.imwrite(output_path, img)
    print(f"Created sample image: {output_path}")
    
    return output_path


def main():
    parser = argparse.ArgumentParser(
        description='Convert grayscale images to halftone black and white'
    )
    parser.add_argument('input', nargs='?', help='Input image path')
    parser.add_argument('-o', '--output', help='Output image path')
    parser.add_argument('-m', '--method', choices=['dots', 'lines'], default='dots',
                        help='Halftone method: dots or lines (default: dots)')
    parser.add_argument('-d', '--dot-size', type=int, default=2,
                        help='Dot size for halftone effect (default: 2)')
    parser.add_argument('-f', '--frequency', type=int, default=10,
                        help='Frequency for line-based halftone (default: 10)')
    parser.add_argument('--sample', action='store_true',
                        help='Create and process a sample gradient image')
    
    args = parser.parse_args()
    
    # Handle sample mode
    if args.sample:
        sample_path = 'sample_grayscale.png'
        output_path = args.output or 'sample_halftone.png'
        create_sample_image(sample_path)
        
        if args.method == 'dots':
            apply_halftone(sample_path, output_path, dot_size=args.dot_size)
        else:
            apply_halftone_dithering(sample_path, output_path, frequency=args.frequency)
        return
    
    # Process provided image
    if not args.input:
        parser.print_help()
        return
    
    # Set default output if not provided
    if not args.output:
        input_path = Path(args.input)
        args.output = input_path.stem + '_halftone.png'
    
    try:
        if args.method == 'dots':
            apply_halftone(args.input, args.output, dot_size=args.dot_size)
        else:
            apply_halftone_dithering(args.input, args.output, frequency=args.frequency)
        
        print("✓ Halftone conversion complete!")
    
    except FileNotFoundError as e:
        print(f"Error: {e}")
    except Exception as e:
        print(f"Error: {e}")


if __name__ == '__main__':
    main()