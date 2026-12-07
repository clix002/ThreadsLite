import { createBrowserRouter } from "react-router";
import { RootLayout } from "@/layouts/RootLayout";
import { ROUTES } from "@/lib/constants";
import { LoginPage, RegisterPage } from "@/pages/AuthPages";
import { FeedPage } from "@/pages/FeedPage";
import { SubmitPage } from "@/pages/SubmitPage";
import { ThreadDetailPage } from "@/pages/ThreadDetailPage";

export const router = createBrowserRouter([
	{
		path: ROUTES.HOME,
		element: <RootLayout />,
		children: [
			{ index: true, element: <FeedPage /> },
			{ path: "threads/:id", element: <ThreadDetailPage /> },
			{ path: "submit", element: <SubmitPage /> },
			{ path: "login", element: <LoginPage /> },
			{ path: "register", element: <RegisterPage /> },
		],
	},
]);
