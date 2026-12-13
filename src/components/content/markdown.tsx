import ReactMarkdown from "react-markdown";

/**
 * Renders CMS markdown. Raw HTML in the source is NOT rendered (react-markdown default), and link targets
 * are limited to http(s), mailto and site-relative paths, so editors cannot inject scripts.
 */
export function Markdown({ source }: { source: string }) {
  return (
    <div className="prose-gi">
      <ReactMarkdown
        urlTransform={(url) => (/^(https?:|mailto:|\/)/i.test(url) ? url : "")}
        components={{
          a: ({ href, children }) => {
            const external = href?.startsWith("http");
            return <a href={href} {...(external ? { rel: "noopener noreferrer nofollow", target: "_blank" } : {})}>{children}</a>;
          },
          img: () => null,
        }}
      >
        {source}
      </ReactMarkdown>
    </div>
  );
}
