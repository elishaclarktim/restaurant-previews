"""
Formats the Pins app's code so it is easy for a person to read:
one statement per line, 2-space indentation, and blank lines kept.

Run from the pins-main folder:
    ~/reels/.venv/bin/python tools/format_code.py
"""
import jsbeautifier
import cssbeautifier

JAVASCRIPT_FILES = ["app.js", "sw.js", "place-photos.js", "place-videos.js"]
CSS_FILES = ["style.css"]


def javascript_options():
    """Settings for the JavaScript formatter."""
    options = jsbeautifier.default_options()
    options.indent_size = 2
    options.max_preserve_newlines = 2      # keep at most one blank line in a row
    options.preserve_newlines = True
    options.space_in_empty_paren = False
    options.brace_style = "collapse"       # always put each statement in a block on its own line
    options.wrap_line_length = 120         # break very long lines
    options.end_with_newline = True
    return options


def css_options():
    """Settings for the CSS formatter."""
    options = cssbeautifier.default_options()
    options.indent_size = 2
    options.end_with_newline = True
    return options


def format_file(path, formatter, options):
    """Read a file, format it, and write it back."""
    with open(path, encoding="utf-8") as file:
        original_code = file.read()

    formatted_code = formatter.beautify(original_code, options)

    with open(path, "w", encoding="utf-8") as file:
        file.write(formatted_code)

    original_lines = original_code.count("\n")
    formatted_lines = formatted_code.count("\n")
    print(f"{path}: {original_lines} lines -> {formatted_lines} lines")


for path in JAVASCRIPT_FILES:
    format_file(path, jsbeautifier, javascript_options())

for path in CSS_FILES:
    format_file(path, cssbeautifier, css_options())
