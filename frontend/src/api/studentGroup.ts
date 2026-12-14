import { api } from "./client";

export type ApiGroupMember = {
    id: number;
    groupId: number;
    student: {
        studentNumber: string;
        firstName: string;
        lastName: string;
        email: string;
    };
    leader: boolean;
};

export type StudentDetails = {
    studentNumber: string;
    firstName: string;
    lastName: string;
    email: string;
};

export type ApiStudentGroup = {
    id: number;
    accountId: string;
    groupName: string;
    projectType: string;
    groupCode: string;
    program: string | null;
    section: string | null;
    email: string | null;
    contactNumber: string | null;
    representative: string | null;
    members: ApiGroupMember[];
};

export const getStudentGroup = () =>
    api.get<ApiStudentGroup>("/student/profile");

export const updateStudentGroup = (profile: {
    groupName: string;
    projectType: string;
    program: string;
    section: string | null;
    email: string;
    contactNumber: string;
    representative: string;
    leader: StudentDetails;
}) => api.put<ApiStudentGroup>("/student/profile", profile);

export const addStudentGroupMember = (student: StudentDetails) =>
    api.post<ApiGroupMember>("/student/members", student);

export const removeStudentGroupMember = (memberId: number) =>
    api.delete<void>(`/student/members/${memberId}`, { responseType: "void" });
