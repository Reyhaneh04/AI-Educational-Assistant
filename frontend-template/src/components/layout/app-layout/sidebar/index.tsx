import { Sidebar, SidebarContent, useSidebar } from "@/components/ui/sidebar";
import { useState } from "react";
import { useLocation } from "react-router";
import { useAuth } from "@/contexts";
import { UsersIcon } from "@/icons";
import { navItems, othersItems, supportItems } from "./data";
import AppSidebarHeader from "./sidebar-header";
import SidebarNavGroup from "./sidebar-nav-group";
import SidebarWidget from "./sidebar-widget";
import type { MenuType, NavItem } from "./types";
import { useLocale } from "@/i18n";
import { isRtl } from "@/i18n/routing";

type MenuSection = {
  type: MenuType;
  labelKey: string;
  items: NavItem[];
};

const findMatchingSubmenu = (
  path: string,
  sections: MenuSection[],
) => {
  for (const section of sections) {
    for (let index = 0; index < section.items.length; index++) {
      const nav = section.items[index];

      if (
        nav.subItems?.some(
          (subItem) =>
            subItem.path === path ||
            (subItem.path === "/ai-settings" &&
              path.startsWith("/ai-settings")),
        )
      ) {
        return { type: section.type, index };
      }
    }
  }

  return null;
};

export default function AppSidebar() {
  const { open, isMobile, isHovered } = useSidebar();
  const { pathname } = useLocation();
  const { isAdmin } = useAuth();

  const locale = useLocale();
  const rtl = isRtl(locale);
  const showContent = open || isHovered || isMobile;

  const visibleNavItems: NavItem[] = isAdmin
    ? [
        ...navItems,
        {
          icon: <UsersIcon className="size-6" />,
          key: "adminPanel",
          path: "/admin",
        },
      ]
    : navItems;

  const menuSections: MenuSection[] = [
    { type: "main", labelKey: "groups.menu", items: visibleNavItems },
    { type: "support", labelKey: "groups.support", items: supportItems },
    { type: "others", labelKey: "groups.others", items: othersItems },
  ];

  const [openSubmenu, setOpenSubmenu] = useState<{
    type: MenuType;
    index: number;
  } | null>(() => findMatchingSubmenu(pathname, menuSections));

  const [prevPathname, setPrevPathname] = useState(pathname);

  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    setOpenSubmenu(findMatchingSubmenu(pathname, menuSections));
  }

  const handleSubmenuToggle = (index: number, menuType: MenuType) => {
    setOpenSubmenu((previous) => {
      if (
        previous &&
        previous.type === menuType &&
        previous.index === index
      ) {
        return null;
      }

      return { type: menuType, index };
    });
  };

  const activeSections = menuSections.filter(
    (section) => section.items.length > 0,
  );

  return (
    <Sidebar
      side={rtl ? "right" : "left"}
      dir={rtl ? "rtl" : "ltr"}
      collapsible="icon"
    >
      <AppSidebarHeader showContent={showContent} />

      <SidebarContent className="overflow-y-auto px-5 duration-300 ease-linear">
        <nav className="mb-6">
          <div className="flex flex-col gap-4">
            {activeSections.map((section) => (
              <SidebarNavGroup
                key={section.type}
                labelKey={section.labelKey}
                menuType={section.type}
                items={section.items}
                openSubmenu={openSubmenu}
                showContent={showContent}
                pathname={pathname}
                onToggleSubmenu={handleSubmenuToggle}
              />
            ))}
          </div>
        </nav>

        <SidebarWidget />
      </SidebarContent>
    </Sidebar>
  );
}
