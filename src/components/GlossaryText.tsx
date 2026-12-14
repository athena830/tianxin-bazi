import React from 'react';
import { GLOSSARY_MAP, HIGHLIGHTABLE_TERMS } from '../data/glossary';

interface GlossaryTextProps {
  text: string;
  onSelectTerm: (term: string) => void;
}

const TERM_REGEX = new RegExp(`(${HIGHLIGHTABLE_TERMS.join('|')})`, 'g');

export const GlossaryText: React.FC<GlossaryTextProps> = ({ text, onSelectTerm }) => {
  const parts = text.split(TERM_REGEX);

  return (
    <>
      {parts.map((part, idx) => {
        const lookupKey = part === '喜用神' ? '用神' : part;
        if (GLOSSARY_MAP[lookupKey]) {
          return (
            <button
              key={idx}
              type="button"
              onClick={() => onSelectTerm(lookupKey)}
              className="inline font-medium text-[#FF9BB0] underline decoration-[#C81E3A]/80 decoration-dashed underline-offset-4 hover:text-[#FFD6DF] hover:decoration-[#FF5C85] transition-colors cursor-pointer"
            >
              {part}
            </button>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </>
  );
};
