import { useMemo, useRef, useEffect } from 'react';
import dynamic from 'next/dynamic';
import 'react-quill/dist/quill.snow.css';

// Dynamically import ReactQuill to avoid SSR issues
const ReactQuill = dynamic(() => import('react-quill'), { ssr: false });

interface RichTextEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  onCopyPasteBlock?: () => void;
  onRightClickBlock?: () => void;
}

export default function RichTextEditor({
  value,
  onChange,
  placeholder = 'Start typing your response...',
  disabled = false,
  onCopyPasteBlock,
  onRightClickBlock,
}: RichTextEditorProps) {
  const quillRef = useRef<any>(null);

  // Customize toolbar - keep it simple and focused
  const modules = useMemo(
    () => ({
      toolbar: {
        container: [
          [{ header: [1, 2, 3, false] }],
          ['bold', 'italic', 'underline', 'strike'],
          [{ list: 'ordered' }, { list: 'bullet' }],
          ['blockquote', 'code-block'],
          ['link'],
          [{ align: [] }],
          ['clean'],
        ],
      },
      clipboard: {
        // Disable copy/paste
        matchVisual: false,
      },
    }),
    []
  );

  const formats = [
    'header',
    'bold',
    'italic',
    'underline',
    'strike',
    'list',
    'bullet',
    'blockquote',
    'code-block',
    'link',
    'align',
  ];

  useEffect(() => {
    if (quillRef.current && onCopyPasteBlock) {
      // Access Quill editor instance - react-quill ref may have editor property or be the editor itself
      const quill = quillRef.current?.getEditor?.() || quillRef.current?.editor || quillRef.current;

      // Guard: ensure quill instance has required properties
      if (!quill || !quill.root || !quill.keyboard || !quill.clipboard) {
        return;
      }
      
      // Block paste events
      const handlePaste = (e: ClipboardEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (onCopyPasteBlock) {
          onCopyPasteBlock();
        }
      };

      // Block copy events
      const handleCopy = (e: ClipboardEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (onCopyPasteBlock) {
          onCopyPasteBlock();
        }
      };

      // Block cut events
      const handleCut = (e: ClipboardEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (onCopyPasteBlock) {
          onCopyPasteBlock();
        }
      };

      // Block right-click context menu
      const handleContextMenu = (e: MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (onRightClickBlock) {
          onRightClickBlock();
        } else if (onCopyPasteBlock) {
          onCopyPasteBlock();
        }
      };

      quill.root.addEventListener('paste', handlePaste, true);
      quill.root.addEventListener('copy', handleCopy, true);
      quill.root.addEventListener('cut', handleCut, true);
      quill.root.addEventListener('contextmenu', handleContextMenu, true);
      
      // Also block context menu on the container
      if (quill.container) {
        quill.container.addEventListener('contextmenu', handleContextMenu, true);
      }

      // Block keyboard shortcuts (Ctrl/Cmd + C, V, X)
      quill.keyboard.addBinding(
        { key: 'c', shortKey: true },
        () => {
          if (onCopyPasteBlock) {
            onCopyPasteBlock();
          }
          return false;
        }
      );

      quill.keyboard.addBinding(
        { key: 'v', shortKey: true },
        () => {
          if (onCopyPasteBlock) {
            onCopyPasteBlock();
          }
          return false;
        }
      );

      quill.keyboard.addBinding(
        { key: 'x', shortKey: true },
        () => {
          if (onCopyPasteBlock) {
            onCopyPasteBlock();
          }
          return false;
        }
      );

      // Disable clipboard module
      quill.clipboard.dangerouslyPasteHTML = () => {};

      return () => {
        quill.root.removeEventListener('paste', handlePaste, true);
        quill.root.removeEventListener('copy', handleCopy, true);
        quill.root.removeEventListener('cut', handleCut, true);
        quill.root.removeEventListener('contextmenu', handleContextMenu, true);
        
        // Remove container listener
        if (quill.container) {
          quill.container.removeEventListener('contextmenu', handleContextMenu, true);
        }
      };
    }
  }, [onCopyPasteBlock]);

  // Also add global keyboard blocking to catch any shortcuts that might escape Quill
  useEffect(() => {
    if (!onCopyPasteBlock) return;

    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      const isModifierPressed = e.ctrlKey || e.metaKey;
      
      if (isModifierPressed && (e.key === 'c' || e.key === 'C')) {
        e.preventDefault();
        e.stopPropagation();
        onCopyPasteBlock();
      }
      
      if (isModifierPressed && (e.key === 'v' || e.key === 'V')) {
        e.preventDefault();
        e.stopPropagation();
        onCopyPasteBlock();
      }
      
      if (isModifierPressed && (e.key === 'x' || e.key === 'X')) {
        e.preventDefault();
        e.stopPropagation();
        onCopyPasteBlock();
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown, true);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown, true);
  }, [onCopyPasteBlock]);

  // Add global right-click blocking
  useEffect(() => {
    if (!onRightClickBlock && !onCopyPasteBlock) return;

    const handleGlobalContextMenu = (e: MouseEvent) => {
      // Check if the click is within the rich text editor
      const editorWrapper = document.querySelector('.rich-text-editor-wrapper');
      const quillContainer = document.querySelector('.ql-container');
      
      if (editorWrapper?.contains(e.target as Node) || quillContainer?.contains(e.target as Node)) {
        e.preventDefault();
        e.stopPropagation();
        if (onRightClickBlock) {
          onRightClickBlock();
        } else if (onCopyPasteBlock) {
          onCopyPasteBlock();
        }
        return false;
      }
    };

    document.addEventListener('contextmenu', handleGlobalContextMenu, true);
    return () => document.removeEventListener('contextmenu', handleGlobalContextMenu, true);
  }, [onRightClickBlock, onCopyPasteBlock]);

  return (
    <div className="rich-text-editor-wrapper">
      <ReactQuill
        ref={quillRef}
        theme="snow"
        value={value}
        onChange={onChange}
        modules={modules}
        formats={formats}
        placeholder={placeholder}
        readOnly={disabled}
        className="rounded-lg border border-white/10"
        style={{ backgroundColor: '#1C1C1E' }}
      />
      <style jsx global>{`
        .rich-text-editor-wrapper .ql-container {
          background-color: #1C1C1E;
          border: 1px solid rgba(255, 255, 255, 0.1);
          border-top: none;
          border-radius: 0 0 0.5rem 0.5rem;
          color: #e5e5e5;
          font-size: 14px;
          min-height: 200px;
        }
        
        .rich-text-editor-wrapper .ql-container.ql-disabled {
          background-color: #1C1C1E;
          opacity: 0.6;
        }
        
        .rich-text-editor-wrapper .ql-editor {
          color: #e5e5e5;
          min-height: 200px;
        }
        
        .rich-text-editor-wrapper .ql-editor.ql-blank::before {
          color: #9CA3AF;
          font-style: normal;
        }
        
        .rich-text-editor-wrapper .ql-toolbar {
          background-color: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.1);
          border-radius: 0.5rem 0.5rem 0 0;
          padding: 8px;
        }
        
        .rich-text-editor-wrapper .ql-toolbar .ql-stroke {
          stroke: rgba(255, 255, 255, 0.4);
        }
        
        .rich-text-editor-wrapper .ql-toolbar .ql-fill {
          fill: rgba(255, 255, 255, 0.4);
        }
        
        .rich-text-editor-wrapper .ql-toolbar .ql-picker-label {
          color: rgba(255, 255, 255, 0.7);
        }
        
        .rich-text-editor-wrapper .ql-toolbar button:hover,
        .rich-text-editor-wrapper .ql-toolbar button.ql-active {
          color: #a78bfa;
        }
        
        .rich-text-editor-wrapper .ql-toolbar button:hover .ql-stroke,
        .rich-text-editor-wrapper .ql-toolbar button.ql-active .ql-stroke {
          stroke: #a78bfa;
        }
        
        .rich-text-editor-wrapper .ql-toolbar button:hover .ql-fill,
        .rich-text-editor-wrapper .ql-toolbar button.ql-active .ql-fill {
          fill: #a78bfa;
        }
        
        .rich-text-editor-wrapper .ql-snow .ql-picker.ql-expanded .ql-picker-options {
          background-color: #1C1C1E;
          border: 1px solid rgba(255, 255, 255, 0.1);
        }
        
        .rich-text-editor-wrapper .ql-snow .ql-picker-options .ql-picker-item {
          color: rgba(255, 255, 255, 0.8);
        }
        
        .rich-text-editor-wrapper .ql-snow .ql-picker-options .ql-picker-item:hover {
          background-color: rgba(255, 255, 255, 0.1);
          color: #a78bfa;
        }
        
        .rich-text-editor-wrapper .ql-snow .ql-tooltip {
          background-color: #1C1C1E;
          border: 1px solid rgba(255, 255, 255, 0.1);
          color: rgba(255, 255, 255, 0.8);
        }
        
        .rich-text-editor-wrapper .ql-snow .ql-tooltip input {
          background-color: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.1);
          color: #e5e5e5;
        }
        
        .rich-text-editor-wrapper .ql-snow a {
          color: #a78bfa;
        }
        
        .rich-text-editor-wrapper .ql-snow .ql-editor blockquote {
          border-left: 4px solid #a78bfa;
          color: rgba(255, 255, 255, 0.8);
        }
        
        .rich-text-editor-wrapper .ql-snow .ql-editor code,
        .rich-text-editor-wrapper .ql-snow .ql-editor pre.ql-syntax {
          background-color: rgba(255, 255, 255, 0.08);
          color: #34d399;
          border-radius: 4px;
        }
      `}</style>
    </div>
  );
}
