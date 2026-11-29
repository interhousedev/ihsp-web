"use client"

import { api, keys, patchAdminGroup, type GroupDetail } from "@ihsp/api"
import { useT } from "@ihsp/i18n"
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Switch } from "@ihsp/ui"
import { useEffect, useState } from "react"
import { LabeledField } from "../../shared/components/labeled-field"
import { SelectField } from "../../shared/components/select-field"
import { useAdminMutation } from "../../shared/hooks/use-admin-mutation"
import { useTeacherOptions } from "../../shared/hooks/use-lookups"
import { fullName } from "../../shared/utils/names"
import { TOUCH } from "../../shared/utils/touch"

/** Curator (a teacher), head student (one of the group's students) and archive state of a group (UF-ADM-04 step 3). */
export function GroupPeopleCard({ group }: { group: GroupDetail }) {
  const t = useT("groups.view")
  const teachers = useTeacherOptions()
  const [curatorId, setCuratorId] = useState(group.curator?.id ?? "")
  const [headId, setHeadId] = useState(group.head_student?.id ?? "")
  const [name, setName] = useState(group.name)
  const [semester, setSemester] = useState(group.current_semester ? String(group.current_semester) : "")
  const [status, setStatus] = useState<GroupDetail["status"]>(group.status)
  const [homeroom, setHomeroom] = useState(group.homeroom ?? "")
  const [studentsHidden, setStudentsHidden] = useState(group.students_hidden ?? false)

  useEffect(() => {
    setCuratorId(group.curator?.id ?? "")
    setHeadId(group.head_student?.id ?? "")
    setStatus(group.status)
    setName(group.name)
    setSemester(group.current_semester ? String(group.current_semester) : "")
    setHomeroom(group.homeroom ?? "")
    setStudentsHidden(group.students_hidden ?? false)
  }, [group])

  const nameChanged = name.trim() !== group.name && name.trim() !== ""
  const semesterChanged = semester !== "" && semester !== String(group.current_semester ?? "")
  const homeroomChanged = homeroom.trim() !== (group.homeroom ?? "")
  const hiddenChanged = studentsHidden !== (group.students_hidden ?? false)
  const changed =
    nameChanged ||
    semesterChanged ||
    homeroomChanged ||
    hiddenChanged ||
    curatorId !== (group.curator?.id ?? "") ||
    headId !== (group.head_student?.id ?? "") ||
    status !== group.status
  const headChanged = headId !== (group.head_student?.id ?? "")
  const save = useAdminMutation({
    mutationFn: async () => {
      // The head student has its own endpoint, which checks the student is a member of this group.
      if (headChanged)
        await api.put<void>(`/v1/admin/groups/${encodeURIComponent(group.id)}/head-student`, {
          student_id: headId || null,
        })
      if (
        nameChanged ||
        semesterChanged ||
        homeroomChanged ||
        hiddenChanged ||
        curatorId !== (group.curator?.id ?? "") ||
        status !== group.status
      )
        await patchAdminGroup(group.id, {
          ...(nameChanged ? { name: name.trim() } : {}),
          ...(semesterChanged ? { current_semester: Number(semester) } : {}),
          ...(curatorId !== (group.curator?.id ?? "") ? { curator_id: curatorId || null } : {}),
          ...(status !== group.status ? { status } : {}),
          ...(homeroomChanged ? { homeroom: homeroom.trim() || null } : {}),
          ...(hiddenChanged ? { students_hidden: studentsHidden } : {}),
        })
    },
    invalidate: [keys.admin.groups.all(), keys.staff.groups.list()],
    success: t("saved"),
  })

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("people")}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-2">
        <LabeledField label={t("name")} htmlFor="group-name">
          <Input
            id="group-name"
            value={name}
            maxLength={64}
            className={TOUCH}
            onChange={(e) => setName(e.target.value)}
          />
        </LabeledField>
        <LabeledField label={t("semesterField")} htmlFor="group-semester">
          <SelectField
            id="group-semester"
            value={semester}
            emptyLabel={t("none")}
            options={Array.from({ length: 8 }, (_, index) => ({ value: String(index + 1), label: String(index + 1) }))}
            onChange={setSemester}
          />
        </LabeledField>
        <LabeledField label={t("curator")} htmlFor="group-curator">
          <SelectField
            id="group-curator"
            value={curatorId}
            emptyLabel={t("none")}
            options={(teachers.data ?? []).map((teacher) => ({ value: teacher.id, label: fullName(teacher) }))}
            onChange={setCuratorId}
          />
        </LabeledField>
        <LabeledField label={t("headStudent")} htmlFor="group-head">
          <SelectField
            id="group-head"
            value={headId}
            emptyLabel={t("none")}
            options={group.students
              .filter((student) => student.status === "active")
              .map((student) => ({ value: student.user_id, label: fullName(student) }))}
            onChange={setHeadId}
          />
        </LabeledField>
        <LabeledField label={t("homeroom")} htmlFor="group-homeroom">
          <Input
            id="group-homeroom"
            value={homeroom}
            maxLength={64}
            className={TOUCH}
            onChange={(e) => setHomeroom(e.target.value)}
          />
        </LabeledField>
        <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 sm:col-span-2">
          <span className="min-w-0">
            <span className="block text-sm font-medium">{t("hideStudents")}</span>
            <span className="text-muted-foreground block text-xs">{t("hideStudentsHint")}</span>
          </span>
          <Switch aria-label={t("hideStudents")} checked={studentsHidden} onCheckedChange={setStudentsHidden} />
        </label>
        <LabeledField label={t("status")} htmlFor="group-status">
          <SelectField
            id="group-status"
            value={status}
            options={[
              { value: "active", label: t("statusActive") },
              { value: "archived", label: t("statusArchived") },
            ]}
            onChange={(value) => setStatus(value === "archived" ? "archived" : "active")}
          />
        </LabeledField>
        <div className="flex items-end">
          <Button type="button" className={TOUCH} disabled={!changed || save.isPending} onClick={() => save.mutate()}>
            {t("save")}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
