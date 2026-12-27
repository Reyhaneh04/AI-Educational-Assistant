
import {
  BoxIcon,
  LayoutGridIcon,
  ListIcon,
  PageIcon,
  PluginIcon,
  UserCircleIcon,
} from "@/icons";

import type { NavItem } from "./types";

export const navItems: NavItem[] = [
  {
    icon: <LayoutGridIcon className="size-6" />,
    key: "dashboard",
    subItems: [
      {
        key: "ecommerceHome",
        path: "/",
      },
    ],
  },
  {
    icon: <PageIcon className="size-6" />,
    key: "educationalDocuments",
    path: "/documents",
  },
  {
    icon: <PluginIcon className="size-6" />,
    key: "uploadDocument",
    path: "/upload",
  },
  {
    icon: <ListIcon className="size-6" />,
    key: "chatWithDocuments",
    path: "/chat",
  },
  {
    icon: <BoxIcon className="size-6" />,
    key: "educationalTools",
    path: "/tools",
  },
  {
    icon: <UserCircleIcon className="size-6" />,
    key: "userProfile",
    subItems: [
      {
        key: "profileOverview",
        path: "/profile",
      },
      {
        key: "signIn",
        path: "/signin",
      },
      {
        key: "signUp",
        path: "/signup",
      },
    ],
  },
];

export const othersItems: NavItem[] = [];

export const supportItems: NavItem[] = [];
