import React from 'react';

// Hiển thị phần Markdown tối thiểu mà workflow NAVi trả về: **đậm**, [liên kết](https://...), dòng "- ".
// Không dùng dangerouslySetInnerHTML: mọi nội dung đều là text node của React.
const INLINE = /\*\*([^*\n]+)\*\*|\[((?:\\.|[^\]\\\n])+)\]\((https?:\/\/[^\s()<>]+)\)/g;

function unescape(text: string) {
  return text.replace(/\\([\\`*_[\]])/g, '$1');
}

function inline(text: string, key: string) {
  const parts: React.ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(INLINE)) {
    const index = match.index ?? 0;
    if (index > last) parts.push(unescape(text.slice(last, index)));
    if (match[1]) {
      parts.push(<strong key={`${key}-${index}`}>{unescape(match[1])}</strong>);
    } else {
      parts.push(
        <a key={`${key}-${index}`} href={match[3]} target="_blank" rel="noreferrer" className="underline text-[#216756]">
          {unescape(match[2])}
        </a>,
      );
    }
    last = index + match[0].length;
  }
  if (last < text.length) parts.push(unescape(text.slice(last)));
  return parts;
}

export default function RichText({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/);
  return (
    <>
      {blocks.map((block, b) => {
        const lines = block.split('\n');
        if (lines.every((line) => /^\s*-\s+/.test(line))) {
          return (
            <ul key={b} className="list-disc pl-5 space-y-0.5 my-1">
              {lines.map((line, l) => <li key={l}>{inline(line.replace(/^\s*-\s+/, ''), `${b}-${l}`)}</li>)}
            </ul>
          );
        }
        return (
          <p key={b} className={b ? 'mt-2' : undefined}>
            {lines.map((line, l) => (
              <React.Fragment key={l}>
                {l > 0 && <br />}
                {/^\s*-\s+/.test(line) ? <>• {inline(line.replace(/^\s*-\s+/, ''), `${b}-${l}`)}</> : inline(line, `${b}-${l}`)}
              </React.Fragment>
            ))}
          </p>
        );
      })}
    </>
  );
}
