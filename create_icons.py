#!/usr/bin/env python3
"""
Simple script to create basic PNG icons for the Chrome extension.
This creates simple colored rectangles as placeholders.

For production, you'd want to use proper design tools or convert from SVG.
"""

try:
    from PIL import Image, ImageDraw
except ImportError:
    print("PIL/Pillow not available. Creating text files as placeholders.")
    import os

    def create_placeholder_file(size, filename):
        with open(filename, 'w') as f:
            f.write(f"Placeholder for {size}x{size} icon.\n")
            f.write("Replace with actual PNG icon for production.\n")
            f.write("Icon should be a blue circle with white bookmark/scroll marks.\n")

    # Create placeholder files
    create_placeholder_file(16, "assets/icon16.txt")
    create_placeholder_file(48, "assets/icon48.txt")
    create_placeholder_file(128, "assets/icon128.txt")

    print("Created placeholder text files. Replace with actual PNG icons.")
    exit()

def create_icon(size, filename):
    # Create a new image with transparency
    image = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)

    # Draw background circle
    margin = size // 8
    draw.ellipse([margin, margin, size - margin, size - margin],
                fill=(66, 133, 244, 255))  # Google Blue

    # Draw three dots representing scroll marks
    dot_radius = size // 16
    center_x = size // 2

    # Vertical positions for three dots
    dot_positions = [
        size // 3,
        size // 2,
        size * 2 // 3
    ]

    for y in dot_positions:
        draw.ellipse([center_x - dot_radius, y - dot_radius,
                     center_x + dot_radius, y + dot_radius],
                    fill=(255, 255, 255, 255))  # White dots

    # Draw small lines next to dots
    line_start = center_x + dot_radius * 2
    line_length = size // 6
    line_width = max(1, size // 32)

    for y in dot_positions:
        draw.rectangle([line_start, y - line_width // 2,
                       line_start + line_length, y + line_width // 2],
                      fill=(255, 255, 255, 255))

    image.save(filename, 'PNG')
    print(f"Created {filename}")

# Create icons in different sizes
create_icon(16, "assets/icon16.png")
create_icon(48, "assets/icon48.png")
create_icon(128, "assets/icon128.png")

print("Icons created successfully!")