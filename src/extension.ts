import * as vscode from 'vscode';
import * as path from 'path';

interface CodeContext {
  symbolName: string | null;
  symbolType: SymbolType | null;
  startLine: number;
  endLine: number;
  filePath: string;
  relativePath: string;
  positionContext: PositionContext;
  hasSelection: boolean;
}

type SymbolType = 
  | 'function'
  | 'arrow-function'
  | 'class'
  | 'method'
  | 'interface'
  | 'type'
  | 'enum'
  | 'variable'
  | 'constant'
  | 'import'
  | 'export'
  | 'object'
  | 'array'
  | 'jsx-component'
  | 'hook'
  | 'unknown';

type PositionContext = 
  | 'beginning-of-file'
  | 'end-of-file'
  | 'imports-section'
  | 'exports-section'
  | 'inside-function'
  | 'inside-class'
  | 'top-level'
  | 'unknown';

export function activate(context: vscode.ExtensionContext) {
  console.log('LLM Copy extension is now active');

  const copyCommand = vscode.commands.registerCommand('llm-copy.copy', async () => {
    await copyToClipboard(false);
  });

  const copyWithContextCommand = vscode.commands.registerCommand('llm-copy.copyWithContext', async () => {
    await copyToClipboard(true);
  });

  context.subscriptions.push(copyCommand, copyWithContextCommand);
}

async function copyToClipboard(includeContext: boolean): Promise<void> {
  const editor = vscode.window.activeTextEditor;
  
  if (!editor) {
    vscode.window.showWarningMessage('LLM Copy: No active editor');
    return;
  }

  const context = await analyzeCodeContext(editor);
  const formattedText = formatForClipboard(context, includeContext);
  
  await vscode.env.clipboard.writeText(formattedText);
  
  const config = vscode.workspace.getConfiguration('llmCopy');
  if (config.get<boolean>('showNotification', true)) {
    vscode.window.showInformationMessage(`Copied: ${truncate(formattedText, 80)}`);
  }
}

async function analyzeCodeContext(editor: vscode.TextEditor): Promise<CodeContext> {
  const document = editor.document;
  const selection = editor.selection;
  const hasSelection = !selection.isEmpty;
  
  // Get file paths
  const filePath = document.uri.fsPath;
  const relativePath = getRelativePath(document.uri);
  
  // Determine line range
  let startLine: number;
  let endLine: number;
  
  if (hasSelection) {
    startLine = selection.start.line + 1; // 1-indexed
    endLine = selection.end.line + 1;
  } else {
    // Try to find the enclosing symbol
    const symbolRange = await findEnclosingSymbol(document, selection.active);
    if (symbolRange) {
      startLine = symbolRange.start.line + 1;
      endLine = symbolRange.end.line + 1;
    } else {
      startLine = selection.active.line + 1;
      endLine = startLine;
    }
  }
  
  // Get the text content to analyze
  const textRange = new vscode.Range(startLine - 1, 0, endLine - 1, document.lineAt(endLine - 1).text.length);
  const selectedText = document.getText(textRange);
  
  // Detect symbol type and name
  const { symbolName, symbolType } = detectSymbol(selectedText, document.languageId);
  
  // Detect position context
  const positionContext = detectPositionContext(document, startLine - 1, endLine - 1);
  
  return {
    symbolName,
    symbolType,
    startLine,
    endLine,
    filePath,
    relativePath,
    positionContext,
    hasSelection,
  };
}

async function findEnclosingSymbol(
  document: vscode.TextDocument, 
  position: vscode.Position
): Promise<vscode.Range | null> {
  try {
    // Try to get document symbols
    const symbols = await vscode.commands.executeCommand<vscode.DocumentSymbol[]>(
      'vscode.executeDocumentSymbolProvider',
      document.uri
    );
    
    if (symbols && symbols.length > 0) {
      const enclosing = findDeepestEnclosingSymbol(symbols, position);
      if (enclosing) {
        return enclosing.range;
      }
    }
  } catch (error) {
    // Symbol provider might not be available
  }
  
  // Fallback: try to find enclosing braces or definition
  return findEnclosingBlock(document, position);
}

function findDeepestEnclosingSymbol(
  symbols: vscode.DocumentSymbol[], 
  position: vscode.Position
): vscode.DocumentSymbol | null {
  for (const symbol of symbols) {
    if (symbol.range.contains(position)) {
      // Check children first (deepest match)
      const childMatch = findDeepestEnclosingSymbol(symbol.children, position);
      return childMatch || symbol;
    }
  }
  return null;
}

function findEnclosingBlock(
  document: vscode.TextDocument, 
  position: vscode.Position
): vscode.Range | null {
  const text = document.getText();
  const lines = text.split('\n');
  const currentLine = position.line;
  
  // Look backwards for function/class/method definition
  let startLine = currentLine;
  let braceCount = 0;
  let foundStart = false;
  
  for (let i = currentLine; i >= 0; i--) {
    const line = lines[i];
    
    // Count braces
    for (const char of line) {
      if (char === '}') braceCount++;
      if (char === '{') braceCount--;
    }
    
    // Check for definition patterns
    if (braceCount <= 0 && isDefinitionLine(line)) {
      startLine = i;
      foundStart = true;
      break;
    }
  }
  
  if (!foundStart) {
    return null;
  }
  
  // Find the end of the block
  braceCount = 0;
  let foundFirstBrace = false;
  
  for (let i = startLine; i < lines.length; i++) {
    const line = lines[i];
    
    for (const char of line) {
      if (char === '{') {
        braceCount++;
        foundFirstBrace = true;
      }
      if (char === '}') {
        braceCount--;
        if (foundFirstBrace && braceCount === 0) {
          return new vscode.Range(startLine, 0, i, lines[i].length);
        }
      }
    }
  }
  
  return null;
}

function isDefinitionLine(line: string): boolean {
  const patterns = [
    /^\s*(export\s+)?(async\s+)?function\s+\w+/,
    /^\s*(export\s+)?(const|let|var)\s+\w+\s*=\s*(async\s+)?\(/,
    /^\s*(export\s+)?(const|let|var)\s+\w+\s*=\s*(async\s+)?\s*\w*\s*=>/,
    /^\s*(export\s+)?class\s+\w+/,
    /^\s*(export\s+)?interface\s+\w+/,
    /^\s*(export\s+)?type\s+\w+/,
    /^\s*(export\s+)?enum\s+\w+/,
    /^\s*(public|private|protected|static|async)?\s*\w+\s*\([^)]*\)\s*[:{]/,
  ];
  
  return patterns.some(pattern => pattern.test(line));
}

function detectSymbol(text: string, languageId: string): { symbolName: string | null; symbolType: SymbolType | null } {
  const firstLine = text.split('\n')[0].trim();
  
  // React/JSX Component (arrow function or function)
  const jsxComponentMatch = text.match(/(?:export\s+)?(?:const|function)\s+([A-Z][a-zA-Z0-9]*)\s*(?:=|[(<])/);
  if (jsxComponentMatch && (text.includes('return') || text.includes('=>'))) {
    if (text.includes('<') && (text.includes('/>') || text.includes('</'))) {
      return { symbolName: jsxComponentMatch[1], symbolType: 'jsx-component' };
    }
  }
  
  // React Hook
  const hookMatch = text.match(/(?:export\s+)?(?:const|function)\s+(use[A-Z][a-zA-Z0-9]*)/);
  if (hookMatch) {
    return { symbolName: hookMatch[1], symbolType: 'hook' };
  }
  
  // Regular function
  const functionMatch = text.match(/(?:export\s+)?(?:async\s+)?function\s+(\w+)/);
  if (functionMatch) {
    return { symbolName: functionMatch[1], symbolType: 'function' };
  }
  
  // Arrow function
  const arrowMatch = text.match(/(?:export\s+)?(?:const|let|var)\s+(\w+)\s*=\s*(?:async\s+)?(?:\([^)]*\)|[a-zA-Z_]\w*)\s*=>/);
  if (arrowMatch) {
    return { symbolName: arrowMatch[1], symbolType: 'arrow-function' };
  }
  
  // Class
  const classMatch = text.match(/(?:export\s+)?(?:abstract\s+)?class\s+(\w+)/);
  if (classMatch) {
    return { symbolName: classMatch[1], symbolType: 'class' };
  }
  
  // Interface
  const interfaceMatch = text.match(/(?:export\s+)?interface\s+(\w+)/);
  if (interfaceMatch) {
    return { symbolName: interfaceMatch[1], symbolType: 'interface' };
  }
  
  // Type alias
  const typeMatch = text.match(/(?:export\s+)?type\s+(\w+)/);
  if (typeMatch) {
    return { symbolName: typeMatch[1], symbolType: 'type' };
  }
  
  // Enum
  const enumMatch = text.match(/(?:export\s+)?enum\s+(\w+)/);
  if (enumMatch) {
    return { symbolName: enumMatch[1], symbolType: 'enum' };
  }
  
  // Constant/Variable with object
  const objectMatch = text.match(/(?:export\s+)?const\s+(\w+)\s*=\s*\{/);
  if (objectMatch) {
    return { symbolName: objectMatch[1], symbolType: 'object' };
  }
  
  // Constant/Variable with array
  const arrayMatch = text.match(/(?:export\s+)?const\s+(\w+)\s*=\s*\[/);
  if (arrayMatch) {
    return { symbolName: arrayMatch[1], symbolType: 'array' };
  }
  
  // Generic variable/constant
  const varMatch = text.match(/(?:export\s+)?(?:const|let|var)\s+(\w+)/);
  if (varMatch) {
    return { symbolName: varMatch[1], symbolType: 'variable' };
  }
  
  // Import statement
  if (firstLine.startsWith('import ')) {
    const importMatch = text.match(/import\s+(?:\{[^}]+\}|[\w*]+(?:\s+as\s+\w+)?|\*\s+as\s+\w+)/);
    return { symbolName: importMatch ? 'imports' : null, symbolType: 'import' };
  }
  
  // Export statement
  if (firstLine.startsWith('export ')) {
    return { symbolName: null, symbolType: 'export' };
  }
  
  return { symbolName: null, symbolType: 'unknown' };
}

function detectPositionContext(
  document: vscode.TextDocument, 
  startLine: number, 
  endLine: number
): PositionContext {
  const totalLines = document.lineCount;
  const threshold = 3;
  
  // Beginning of file
  if (startLine < threshold) {
    return 'beginning-of-file';
  }
  
  // End of file
  if (endLine >= totalLines - threshold) {
    return 'end-of-file';
  }
  
  // Check surrounding content
  const precedingText = document.getText(new vscode.Range(0, 0, startLine, 0));
  const followingText = document.getText(new vscode.Range(endLine + 1, 0, Math.min(endLine + 10, totalLines), 0));
  
  // Imports section (mostly imports before and after)
  if (isImportHeavy(precedingText) && (startLine < 30)) {
    return 'imports-section';
  }
  
  // Exports section
  if (isExportHeavy(followingText) || (endLine >= totalLines - 10 && hasExports(followingText))) {
    return 'exports-section';
  }
  
  return 'top-level';
}

function isImportHeavy(text: string): boolean {
  const lines = text.split('\n').filter(l => l.trim().length > 0);
  const importLines = lines.filter(l => l.trim().startsWith('import '));
  return importLines.length / Math.max(lines.length, 1) > 0.5;
}

function isExportHeavy(text: string): boolean {
  const lines = text.split('\n').filter(l => l.trim().length > 0);
  const exportLines = lines.filter(l => l.trim().startsWith('export '));
  return exportLines.length / Math.max(lines.length, 1) > 0.3;
}

function hasExports(text: string): boolean {
  return text.includes('export ');
}

function formatForClipboard(context: CodeContext, includeContext: boolean): string {
  const config = vscode.workspace.getConfiguration('llmCopy');
  const useRelative = config.get<boolean>('useRelativePath', true);
  const filePath = useRelative ? context.relativePath : context.filePath;
  
  const parts: string[] = [];
  
  // Symbol name and type
  if (context.symbolName) {
    parts.push(context.symbolName);
  } else if (context.symbolType && context.symbolType !== 'unknown') {
    parts.push(formatSymbolType(context.symbolType));
  }
  
  // Line range
  const lineInfo = context.startLine === context.endLine 
    ? `line ${context.startLine}` 
    : `lines ${context.startLine}-${context.endLine}`;
  
  if (parts.length > 0) {
    parts.push(`(${lineInfo})`);
  } else {
    parts.push(lineInfo);
  }
  
  // File path
  parts.push(`in ${filePath}`);
  
  // Context info (optional)
  if (includeContext) {
    const contextDesc = formatPositionContext(context.positionContext);
    if (contextDesc) {
      parts.push(`[${contextDesc}]`);
    }
    
    if (context.symbolType && context.symbolType !== 'unknown' && context.symbolName) {
      parts.push(`- ${formatSymbolType(context.symbolType)}`);
    }
  }
  
  return parts.join(' ');
}

function formatSymbolType(type: SymbolType): string {
  const typeNames: Record<SymbolType, string> = {
    'function': 'function',
    'arrow-function': 'arrow function',
    'class': 'class',
    'method': 'method',
    'interface': 'interface',
    'type': 'type alias',
    'enum': 'enum',
    'variable': 'variable',
    'constant': 'constant',
    'import': 'import statement',
    'export': 'export statement',
    'object': 'object',
    'array': 'array',
    'jsx-component': 'React component',
    'hook': 'React hook',
    'unknown': 'code block',
  };
  
  return typeNames[type] || 'code block';
}

function formatPositionContext(context: PositionContext): string | null {
  const contextNames: Record<PositionContext, string | null> = {
    'beginning-of-file': 'at file start',
    'end-of-file': 'at file end',
    'imports-section': 'in imports',
    'exports-section': 'in exports',
    'inside-function': 'inside function',
    'inside-class': 'inside class',
    'top-level': null,
    'unknown': null,
  };
  
  return contextNames[context];
}

function getRelativePath(uri: vscode.Uri): string {
  const workspaceFolders = vscode.workspace.workspaceFolders;
  
  if (workspaceFolders) {
    for (const folder of workspaceFolders) {
      if (uri.fsPath.startsWith(folder.uri.fsPath)) {
        return path.relative(folder.uri.fsPath, uri.fsPath);
      }
    }
  }
  
  return uri.fsPath;
}

function truncate(str: string, maxLength: number): string {
  if (str.length <= maxLength) return str;
  return str.substring(0, maxLength - 3) + '...';
}

export function deactivate() {}

