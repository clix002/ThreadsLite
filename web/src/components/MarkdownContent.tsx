import { FileCodeIcon } from "lucide-react";
import Markdown from "react-markdown";
import {
	CodeBlock,
	CodeBlockActions,
	CodeBlockContent,
	CodeBlockCopyButton,
	CodeBlockHeader,
	CodeBlockLine,
	CodeBlockTitle,
} from "@/components/ui/code-block";
import { useHighlightedCode } from "@/hooks/use-highlighted-code";
import { cn } from "@/lib/utils";

function HighlightedCodeBlock({
	code,
	language,
}: {
	code: string;
	language: string;
}) {
	const lines = useHighlightedCode(code, language);

	return (
		<CodeBlock className="not-typeset my-3 bg-muted/40">
			<CodeBlockHeader>
				<CodeBlockTitle>
					<FileCodeIcon />
					{language}
				</CodeBlockTitle>
				<CodeBlockActions>
					<CodeBlockCopyButton value={code} />
				</CodeBlockActions>
			</CodeBlockHeader>
			<CodeBlockContent lineNumbers>
				{lines.map((line, index) => (
					// biome-ignore lint/suspicious/noArrayIndexKey: static code lines
					<CodeBlockLine key={index}>{line}</CodeBlockLine>
				))}
			</CodeBlockContent>
		</CodeBlock>
	);
}

export function MarkdownContent({
	content,
	className,
}: {
	content: string;
	className?: string;
}) {
	return (
		<div className={cn("typeset typeset-docs max-w-[37em]", className)}>
			<Markdown
				components={{
					pre({ children }) {
						return <>{children}</>;
					},
					code({ className: codeClassName, children, ...props }) {
						const match = /language-(\w+)/.exec(codeClassName ?? "");
						const raw = String(children).replace(/\n$/, "");

						if (!match) {
							return (
								<code className={codeClassName} {...props}>
									{children}
								</code>
							);
						}

						return <HighlightedCodeBlock code={raw} language={match[1]} />;
					},
				}}
			>
				{content}
			</Markdown>
		</div>
	);
}
