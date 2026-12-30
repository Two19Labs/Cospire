import { Fragment } from "react";

import { blocksOf, piecesOf } from "../rich-text";
import styles from "./rich-text.module.css";

// Question text with its line breaks, tables and fractions. Spans and no `<p>`,
// so it can sit inside an option's label, and React escapes every string.
export function RichText({ className, text }: { className?: string; text: string }) {
  return (
    <span className={className ? `${styles.rich} ${className}` : styles.rich}>
      {blocksOf(text).map((block, index) =>
        block.kind === "text" ? (
          <span className={styles.text} key={index}>
            <Inline text={block.text} />
          </span>
        ) : (
          // Focusable so the keyboard can scroll a wide table.
          <span className={styles.scroll} key={index} tabIndex={0}>
            <table className={styles.table}>
              <thead>
                <tr>
                  {block.rows[0].map((cell, column) =>
                    cell ? (
                      <th key={column} scope="col">
                        <Inline text={cell} />
                      </th>
                    ) : (
                      <td key={column} />
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {block.rows.slice(1).map((row, position) => (
                  <tr key={position}>
                    {row.map((cell, column) => (
                      <td key={column}>
                        <Inline text={cell} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </span>
        ),
      )}
    </span>
  );
}

// The slash and any outer brackets stay in the text, unseen, so a screen reader
// and a copy still get "120/30".
function Inline({ text }: { text: string }) {
  return piecesOf(text).map((piece, index) =>
    typeof piece === "string" ? (
      <Fragment key={index}>{piece}</Fragment>
    ) : (
      <span className={styles.fraction} key={index}>
        {piece.open ? <span className="visually-hidden">{piece.open}</span> : null}
        <span>{piece.num}</span>
        <span className="visually-hidden">{piece.mid}</span>
        <span className={styles.den}>{piece.den}</span>
        {piece.close ? <span className="visually-hidden">{piece.close}</span> : null}
      </span>
    ),
  );
}
