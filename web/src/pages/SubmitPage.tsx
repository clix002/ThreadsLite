import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { Navigate, useNavigate } from "react-router";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
	Field,
	FieldError,
	FieldGroup,
	FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { api, parseApiError } from "@/lib/api";
import { QUERY_KEYS, ROUTES } from "@/lib/constants";
import { useAuthStore } from "@/stores/auth.store";

const submitSchema = z
	.object({
		title: z
			.string()
			.trim()
			.min(3, "Title must be at least 3 characters")
			.max(300),
		url: z.union([z.url("Must be a valid URL").trim(), z.literal("")]),
		content: z.string().trim().max(10000),
	})
	.refine((data) => Boolean(data.url) || Boolean(data.content), {
		message: "Provide either a URL or text content",
		path: ["content"],
	});

type SubmitFormValues = z.infer<typeof submitSchema>;

export function SubmitPage() {
	const user = useAuthStore((s) => s.user);
	const navigate = useNavigate();
	const queryClient = useQueryClient();

	const form = useForm<SubmitFormValues>({
		resolver: zodResolver(submitSchema),
		defaultValues: { title: "", url: "", content: "" },
	});

	if (!user) {
		return <Navigate to={ROUTES.LOGIN} replace />;
	}

	async function onSubmit(values: SubmitFormValues) {
		const res = await api.api.threads.$post({
			json: {
				title: values.title,
				...(values.url ? { url: values.url } : {}),
				...(values.content ? { content: values.content } : {}),
			},
		});

		if (!res.ok) {
			toast.add({
				title: "Could not create thread",
				description: await parseApiError(res),
			});
			return;
		}

		const data = (await res.json()) as { thread: { id: string } };
		await queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.THREADS] });
		void navigate(ROUTES.THREAD_DETAIL(data.thread.id));
	}

	return (
		<Card>
			<CardHeader>
				<CardTitle>Create Thread</CardTitle>
			</CardHeader>
			<CardContent>
				<form
					onSubmit={form.handleSubmit(onSubmit)}
					className="flex flex-col gap-4"
				>
					<FieldGroup>
						<Field data-invalid={Boolean(form.formState.errors.title)}>
							<FieldLabel htmlFor="title">Title</FieldLabel>
							<Input
								id="title"
								placeholder="What do you want to share?"
								aria-invalid={Boolean(form.formState.errors.title)}
								{...form.register("title")}
							/>
							<FieldError errors={[form.formState.errors.title]} />
						</Field>

						<Field data-invalid={Boolean(form.formState.errors.url)}>
							<FieldLabel htmlFor="url">URL (optional)</FieldLabel>
							<Input
								id="url"
								type="url"
								placeholder="https://example.com"
								aria-invalid={Boolean(form.formState.errors.url)}
								{...form.register("url")}
							/>
							<FieldError errors={[form.formState.errors.url]} />
						</Field>

						<Field data-invalid={Boolean(form.formState.errors.content)}>
							<FieldLabel htmlFor="content">
								Text / Markdown (optional)
							</FieldLabel>
							<Textarea
								id="content"
								rows={6}
								placeholder="Write your post in Markdown..."
								aria-invalid={Boolean(form.formState.errors.content)}
								{...form.register("content")}
							/>
							<FieldError errors={[form.formState.errors.content]} />
						</Field>
					</FieldGroup>

					<div>
						<Button type="submit" disabled={form.formState.isSubmitting}>
							{form.formState.isSubmitting ? "Publishing..." : "Publish thread"}
						</Button>
					</div>
				</form>
			</CardContent>
		</Card>
	);
}
