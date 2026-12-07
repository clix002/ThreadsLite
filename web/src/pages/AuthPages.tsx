import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import {
	Field,
	FieldError,
	FieldGroup,
	FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { api, parseApiError } from "@/lib/api";
import { ROUTES } from "@/lib/constants";
import { type AuthUser, useAuthStore } from "@/stores/auth.store";

const authSchema = z.object({
	username: z.string().trim().min(3, "At least 3 characters").max(24),
	password: z.string().min(8, "At least 8 characters").max(128),
});

type AuthFormValues = z.infer<typeof authSchema>;

const AUTH_MODES = {
	LOGIN: "login",
	REGISTER: "register",
} as const;

type AuthMode = (typeof AUTH_MODES)[keyof typeof AUTH_MODES];

const AUTH_CONFIG: Record<
	AuthMode,
	{
		title: string;
		description: string;
		submitLabel: string;
		altText: string;
		altLinkLabel: string;
		altRoute: string;
	}
> = {
	[AUTH_MODES.LOGIN]: {
		title: "Log in",
		description: "Welcome back to ThreadsLite.",
		submitLabel: "Log in",
		altText: "Don't have an account?",
		altLinkLabel: "Register",
		altRoute: ROUTES.REGISTER,
	},
	[AUTH_MODES.REGISTER]: {
		title: "Create account",
		description: "Join ThreadsLite to post, vote, and comment.",
		submitLabel: "Create account",
		altText: "Already have an account?",
		altLinkLabel: "Log in",
		altRoute: ROUTES.LOGIN,
	},
};

function AuthFormCard({ mode }: { mode: AuthMode }) {
	const config = AUTH_CONFIG[mode];
	const setSession = useAuthStore((s) => s.setSession);
	const navigate = useNavigate();

	const form = useForm<AuthFormValues>({
		resolver: zodResolver(authSchema),
		defaultValues: { username: "", password: "" },
	});

	async function onSubmit(values: AuthFormValues) {
		const res =
			mode === AUTH_MODES.LOGIN
				? await api.api.auth.login.$post({ json: values })
				: await api.api.auth.register.$post({ json: values });

		if (!res.ok) {
			toast.add({
				title: `${config.title} failed`,
				description: await parseApiError(res),
			});
			return;
		}

		const data = (await res.json()) as {
			user: AuthUser;
			accessToken: string;
		};
		setSession(data.user, data.accessToken);
		void navigate(ROUTES.HOME);
	}

	return (
		<div className="mx-auto w-full max-w-md pt-6">
			<Card>
				<CardHeader>
					<CardTitle>{config.title}</CardTitle>
					<CardDescription>{config.description}</CardDescription>
				</CardHeader>
				<CardContent>
					<form
						id={`auth-${mode}`}
						onSubmit={form.handleSubmit(onSubmit)}
						className="flex flex-col gap-4"
					>
						<FieldGroup>
							<Field data-invalid={Boolean(form.formState.errors.username)}>
								<FieldLabel htmlFor="username">Username</FieldLabel>
								<Input
									id="username"
									autoComplete="username"
									aria-invalid={Boolean(form.formState.errors.username)}
									{...form.register("username")}
								/>
								<FieldError errors={[form.formState.errors.username]} />
							</Field>

							<Field data-invalid={Boolean(form.formState.errors.password)}>
								<FieldLabel htmlFor="password">Password</FieldLabel>
								<Input
									id="password"
									type="password"
									autoComplete={
										mode === AUTH_MODES.LOGIN
											? "current-password"
											: "new-password"
									}
									aria-invalid={Boolean(form.formState.errors.password)}
									{...form.register("password")}
								/>
								<FieldError errors={[form.formState.errors.password]} />
							</Field>
						</FieldGroup>
					</form>
				</CardContent>
				<CardFooter className="flex items-center justify-between gap-4">
					<span className="text-xs text-muted-foreground">
						{config.altText}{" "}
						<Link to={config.altRoute} className="underline">
							{config.altLinkLabel}
						</Link>
					</span>
					<Button
						type="submit"
						form={`auth-${mode}`}
						disabled={form.formState.isSubmitting}
					>
						{form.formState.isSubmitting
							? "Please wait..."
							: config.submitLabel}
					</Button>
				</CardFooter>
			</Card>
		</div>
	);
}

export function LoginPage() {
	return <AuthFormCard mode={AUTH_MODES.LOGIN} />;
}

export function RegisterPage() {
	return <AuthFormCard mode={AUTH_MODES.REGISTER} />;
}
