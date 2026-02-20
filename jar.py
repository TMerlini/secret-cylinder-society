import os
import sys
import cv2
import numpy as np
import matplotlib.pyplot as plt
from mpl_toolkits.mplot3d import Axes3D  # needed for 3d projection
from PIL import Image, ImageDraw  # used for overlay
import json


def blur_sides(img, blur_strength=21, edge_width_ratio=0.8):
    h, w = img.shape[:2]
    edge_width = int(w * edge_width_ratio)
    mask = np.zeros((h, w), dtype=np.float32)
    mask[:, :edge_width] = 1
    mask[:, -edge_width:] = 1
    mask = cv2.GaussianBlur(mask, (blur_strength, blur_strength), 0)
    mask = mask[..., np.newaxis]
    blurred = cv2.GaussianBlur(img, (blur_strength, blur_strength), 0)
    blended = img * (1 - mask) + blurred * mask
    return blended.astype(np.uint8)


def generate_jar_top_overlay(color_hex, output_path, width=512, height=512):
    """
    Generate jar top overlay with chain-specific color
    color_hex: RGB hex value (e.g., 0xFF0420 for Optimism red)
    """
    # Extract RGB from hex
    r = (color_hex >> 16) & 0xFF
    g = (color_hex >> 8) & 0xFF
    b = color_hex & 0xFF
    
    # Create overlay image
    overlay = Image.new('RGBA', (width, height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    
    # Draw jar top (ellipse shape)
    center_x = width // 2
    top_y = int(height * 0.3)
    radius_x = int(width * 0.4)
    radius_y = int(height * 0.15)
    
    # Outer ellipse (darker)
    draw.ellipse(
        [center_x - radius_x, top_y - radius_y, center_x + radius_x, top_y + radius_y],
        fill=(max(0, r-30), max(0, g-30), max(0, b-30), 200),
        outline=(r, g, b, 255),
        width=2
    )
    
    # Inner ellipse (brighter)
    inner_radius_x = int(radius_x * 0.85)
    inner_radius_y = int(radius_y * 0.85)
    draw.ellipse(
        [center_x - inner_radius_x, top_y - inner_radius_y - 5, 
         center_x + inner_radius_x, top_y + inner_radius_y - 5],
        fill=(r, g, b, 180),
        outline=(min(255, r+30), min(255, g+30), min(255, b+30), 255),
        width=1
    )
    
    # Highlight
    highlight_radius_x = int(radius_x * 0.6)
    highlight_radius_y = int(radius_y * 0.5)
    draw.ellipse(
        [center_x - highlight_radius_x, top_y - highlight_radius_y - 8,
         center_x + highlight_radius_x, top_y + highlight_radius_y - 8],
        fill=(min(255, r+50), min(255, g+50), min(255, b+50), 120)
    )
    
    overlay.save(output_path, format="PNG")
    print(f"Generated jar top overlay with color RGB({r}, {g}, {b})")


def save_cylinder_textured_image(img, output_path, overlay_path=None, color_hex=None, nphi=600, nz=300, r=1.0):
    # Blur sides
    img = blur_sides(img, blur_strength=21, edge_width_ratio=0.50) 
    img_rgb = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
    img_resized = cv2.resize(img_rgb, (nphi, nz), interpolation=cv2.INTER_LINEAR)
    img_resized = cv2.flip(img_resized, 0)
    img_norm = img_resized.astype(np.float32) / 255.0

    # Cylinder coordinates
    phi = np.linspace(0, 2 * np.pi, nphi)
    z = np.linspace(0, 1.0, nz)
    phi_shifted = phi - phi[nphi // 2]
    PHI, Z = np.meshgrid(phi_shifted, z)
    X = r * np.cos(PHI)
    Y = r * np.sin(PHI)

    # Render cylinder
    fig = plt.figure(figsize=(8, 8), dpi=150)
    ax = fig.add_subplot(111, projection='3d')
    ax.plot_surface(
        X, Y, Z, facecolors=img_norm, rstride=1, cstride=1,
        linewidth=0, antialiased=False, shade=False
    )
    ax.set_axis_off()
    ax.set_xlim(-r, r)
    ax.set_ylim(-r, r)
    ax.set_zlim(0, 1)
    ax.view_init(elev=30, azim=45)
    plt.tight_layout(pad=0)
    plt.subplots_adjust(left=0, right=1, top=1, bottom=0)

    # Save as PNG with transparency
    plt.savefig(output_path, bbox_inches='tight', pad_inches=0, transparent=True, dpi=150, format="png")
    plt.close(fig)

    # Disabled jar top overlay generation - removing blue circle
    # The colored jar top overlay is now disabled - no blue circle will appear
    # Only apply overlay if explicitly provided via overlay_path parameter (not auto-generated)
    if overlay_path and os.path.exists(overlay_path):
        base = Image.open(output_path).convert("RGBA")
        overlay = Image.open(overlay_path).convert("RGBA")
        overlay = overlay.resize(base.size, Image.LANCZOS)
        combined = Image.alpha_composite(base, overlay)
        combined.save(output_path, format="PNG")


def smooth_image_edges(img_path):
    img = cv2.imread(img_path, cv2.IMREAD_UNCHANGED)
    if img is None:
        print(f"Warning: Could not load {img_path} for smoothing.")
        return
    blurred = cv2.GaussianBlur(img, (3, 3), 0)
    cv2.imwrite(img_path, blurred)


def process_images(input_folder, overlay_path):
    if not os.path.isdir(input_folder):
        print("That folder does not exist. Please check the path and try again.")
        return

    output_folder = os.path.join(input_folder, 'modified_images')
    os.makedirs(output_folder, exist_ok=True)

    valid_exts = ('.png', '.jpg', '.jpeg', '.bmp', '.tiff')

    for filename in os.listdir(input_folder):
        if filename.lower().endswith(valid_exts):
            input_path = os.path.join(input_folder, filename)
            img = cv2.imread(input_path)
            if img is None:
                print(f"Warning: Could not read {filename}, skipping.")
                continue

            # Force output filename to .png
            output_filename = os.path.splitext(filename)[0] + ".png"
            output_path = os.path.join(output_folder, output_filename)

            save_cylinder_textured_image(img, output_path, overlay_path)
            print(f"Processed and saved: {output_filename}")

    print(f"All done! Modified images saved in: {output_folder}")


if __name__ == "__main__":
    input_folder = input("Enter the path to the folder containing images: ").strip()
    overlay_path = input("Enter the path to your overlay PNG: ").strip()
    process_images(input_folder, overlay_path)
