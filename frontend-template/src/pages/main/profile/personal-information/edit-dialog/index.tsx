"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { UserCircleIcon } from "@/icons";
import { useTranslations } from "@/i18n";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import type { PersonalInfo } from "../types";
import PersonalDetailsFields from "./personal-details-fields";
import {
  createPersonalInfoSchema,
  type PersonalInfoFormData,
} from "./schema";

interface EditPersonalInfoDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  initialData: PersonalInfo;
  onSave: (data: PersonalInfo) => void;
}

export default function EditPersonalInfoDialog({
  isOpen,
  onOpenChange,
  initialData,
  onSave,
}: EditPersonalInfoDialogProps) {
  const t = useTranslations("profile");

  const personalInfoSchema = createPersonalInfoSchema(t);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<PersonalInfoFormData>({
    resolver: zodResolver(personalInfoSchema),
    mode: "onTouched",
    defaultValues: {
      firstName: initialData.firstName,
      lastName: initialData.lastName,
      email: initialData.email,
      bio: initialData.bio,
      avatarUrl: "",
    },
  });

  const onSubmit = (formData: PersonalInfoFormData) => {
    const firstName = formData.firstName.trim();
    const lastName = formData.lastName.trim();

    const updatedData: PersonalInfo = {
      ...initialData,
      firstName,
      lastName,
      fullName: `${firstName} ${lastName}`.trim(),
      email: formData.email.trim(),
      bio: formData.bio.trim(),
      avatarUrl: "",
    };

    onSave(updatedData);
    onOpenChange(false);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <ScrollArea className="max-h-[80vh]">
          <div className="space-y-6 px-1">
            <DialogHeader>
              <DialogTitle>
                {t("editDialog.title")}
              </DialogTitle>

              <DialogDescription>
                {t("editDialog.description")}
              </DialogDescription>
            </DialogHeader>

            <div className="flex items-center gap-3">
              <UserCircleIcon className="size-12 shrink-0 text-gray-400 dark:text-gray-500" />

              <div className="flex flex-col gap-1">
                <p className="text-base font-semibold text-gray-800 dark:text-white/90">
                  {initialData.fullName}
                </p>

                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {t("studentRole")}
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
              <PersonalDetailsFields
                register={register}
                errors={errors}
              />

              <div className="flex justify-end gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onOpenChange(false)}
                >
                  {t("close")}
                </Button>

                <Button type="submit">
                  {t("saveChanges")}
                </Button>
              </div>
            </form>
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
