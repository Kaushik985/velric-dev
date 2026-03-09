/**
 * Document Viewer Component
 * Renders case study documents with markdown support
 */

import React from 'react';
import { FileText } from 'lucide-react';

interface DocumentViewerProps {
  title: string;
  content: string;
  documentType?: string;
}

export default function DocumentViewer({ title, content, documentType }: DocumentViewerProps) {
  // Simple markdown-like rendering for tables and formatting
  const renderContent = (text: string) => {
    const lines = text.split('\n');
    const elements: React.ReactNode[] = [];
    let inTable = false;
    let tableRows: string[][] = [];
    let tableKey = 0;

    const flushTable = () => {
      if (tableRows.length > 0) {
        elements.push(
          <div key={`table-${tableKey++}`} className="overflow-x-auto my-4">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-white/5">
                  {tableRows[0].map((cell, idx) => (
                    <th key={idx} className="px-3 py-2 text-left font-semibold text-gray-300 border border-white/10">
                      {cell.trim()}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tableRows.slice(2).map((row, rowIdx) => (
                  <tr key={rowIdx} className="hover:bg-white/5">
                    {row.map((cell, cellIdx) => (
                      <td key={cellIdx} className="px-3 py-2 text-gray-400 border border-white/10">
                        {cell.trim()}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
        tableRows = [];
      }
      inTable = false;
    };

    lines.forEach((line, idx) => {
      const trimmed = line.trim();

      // Table detection
      if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
        if (!inTable) {
          inTable = true;
        }
        const cells = trimmed.split('|').filter(c => c.trim() !== '');
        // Skip separator row (contains ---)
        if (!cells.some(c => c.includes('---'))) {
          tableRows.push(cells);
        }
        return;
      } else if (inTable) {
        flushTable();
      }

      // Headers
      if (trimmed.startsWith('# ')) {
        elements.push(
          <h1 key={idx} className="text-2xl font-bold text-white mt-6 mb-3">
            {trimmed.substring(2)}
          </h1>
        );
      } else if (trimmed.startsWith('## ')) {
        elements.push(
          <h2 key={idx} className="text-xl font-semibold text-white mt-5 mb-2 flex items-center gap-2">
            <span className="w-1 h-5 bg-purple-500 rounded-full" />
            {trimmed.substring(3)}
          </h2>
        );
      } else if (trimmed.startsWith('### ')) {
        elements.push(
          <h3 key={idx} className="text-lg font-medium text-gray-200 mt-4 mb-2">
            {trimmed.substring(4)}
          </h3>
        );
      }
      // Horizontal rule
      else if (trimmed === '---') {
        elements.push(<hr key={idx} className="border-white/10 my-4" />);
      }
      // Bold text
      else if (trimmed.startsWith('**') && trimmed.includes(':**')) {
        const parts = trimmed.match(/\*\*(.+?):\*\*\s*(.*)/);
        if (parts) {
          elements.push(
            <p key={idx} className="text-sm text-gray-300 my-1">
              <span className="font-semibold text-white">{parts[1]}:</span> {parts[2]}
            </p>
          );
        }
      }
      // List items
      else if (trimmed.startsWith('- ')) {
        elements.push(
          <li key={idx} className="text-sm text-gray-300 ml-4 my-1 list-disc list-inside">
            {trimmed.substring(2)}
          </li>
        );
      }
      // Empty line
      else if (trimmed === '') {
        elements.push(<div key={idx} className="h-2" />);
      }
      // Regular paragraph
      else {
        elements.push(
          <p key={idx} className="text-sm text-gray-300 my-2 leading-relaxed">
            {trimmed}
          </p>
        );
      }
    });

    // Flush any remaining table
    if (inTable) {
      flushTable();
    }

    return elements;
  };

  return (
    <div className="h-full flex flex-col">
      {/* Document Header */}
      <div className="px-5 py-4 border-b border-white/10 bg-white/5">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-purple-500/20 rounded-lg">
            <FileText className="w-5 h-5 text-purple-400" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-white">{title}</h2>
            {documentType && (
              <span className="text-xs text-gray-500 uppercase tracking-wide">{documentType}</span>
            )}
          </div>
        </div>
      </div>

      {/* Document Content */}
      <div className="flex-1 overflow-y-auto p-5">
        <div className="max-w-none prose prose-invert prose-sm">
          {renderContent(content)}
        </div>
      </div>
    </div>
  );
}
