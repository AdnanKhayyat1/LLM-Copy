# LLM Copy

**Copy code references in plain English format, perfect for pasting into Claude Code or other LLM tools.**

![LLM Copy Demo](images/demo.gif)

## Features

LLM Copy intelligently detects what you're highlighting or where your cursor is positioned and generates a clean, descriptive reference that's perfect for pasting into AI coding assistants like Claude.

### Smart Detection

- **React Components**: `DownloadPdfButton (lines 24-49) in src/components/Button.tsx - React component`
- **Hooks**: `useAuth (lines 12-45) in src/hooks/useAuth.ts - React hook`
- **Functions**: `calculateTotal (lines 100-120) in src/utils/math.ts`
- **Classes**: `UserService (lines 5-89) in src/services/UserService.ts - class`
- **Types/Interfaces**: `UserProps (lines 1-10) in src/types.ts - interface`
- **And more**: variables, enums, imports, exports, objects, arrays

### Position Awareness

The extension understands context:
- **Beginning of file**: Useful for referencing file headers or configurations
- **Imports section**: Automatically detected when in import blocks
- **End of file**: For exports and module endings

### How It Works

1. **With Selection**: Highlight any code block
2. **Without Selection**: Place your cursor inside a function/class/component, and LLM Copy will automatically detect the enclosing block

## Usage

### Keyboard Shortcuts

| Command | Mac | Windows/Linux |
|---------|-----|---------------|
| LLM Copy | `Cmd+Shift+L` | `Ctrl+Shift+L` |
| LLM Copy (with context) | `Cmd+Shift+Alt+L` | `Ctrl+Shift+Alt+L` |

### Command Palette

1. Press `Cmd+Shift+P` (Mac) or `Ctrl+Shift+P` (Windows/Linux)
2. Type "LLM Copy"
3. Select the command

### Right-Click Context Menu

Right-click on any selection to see "LLM Copy" in the context menu.

## Examples

### Basic Copy

Highlighting a React component:

```
DownloadPdfButton (lines 24-49) in src/frontend/components/Button.tsx
```

### Copy with Context

Using "LLM Copy (with context)" adds additional metadata:

```
DownloadPdfButton (lines 24-49) in src/frontend/components/Button.tsx [at file start] - React component
```

### Cursor Positioning

Just place your cursor inside a function (no selection needed):

```
handleSubmit (lines 45-78) in src/pages/Login.tsx
```

## Configuration

Open Settings (`Cmd+,` or `Ctrl+,`) and search for "LLM Copy":

| Setting | Default | Description |
|---------|---------|-------------|
| `llmCopy.useRelativePath` | `true` | Use relative path from workspace root |
| `llmCopy.showNotification` | `true` | Show notification when content is copied |
| `llmCopy.includeWorkspaceName` | `false` | Include workspace name in the reference |

## Installation

### From VS Code Marketplace

1. Open VS Code
2. Go to Extensions (`Cmd+Shift+X` or `Ctrl+Shift+X`)
3. Search for "LLM Copy"
4. Click Install

### From VSIX File

1. Download the `.vsix` file from releases
2. Open VS Code
3. Go to Extensions
4. Click the `...` menu → "Install from VSIX..."
5. Select the downloaded file

## Why LLM Copy?

When working with AI coding assistants like Claude Code, you often need to reference specific parts of your codebase. Instead of manually typing:

> "Look at the DownloadPdfButton component around line 24 in the Button.tsx file in the frontend folder"

Just highlight the code, press `Cmd+Shift+L`, and paste:

> "DownloadPdfButton (lines 24-49) in src/frontend/components/Button.tsx"

Clean, precise, and instantly usable by any LLM.

## Building from Source

```bash
# Clone the repository
git clone https://github.com/your-username/llm-copy.git
cd llm-copy

# Install dependencies
npm install

# Compile
npm run compile

# Package
npm run package
```

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## License

MIT License - see [LICENSE](LICENSE) for details.

