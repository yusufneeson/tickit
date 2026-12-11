export type RegisterParameters = {
  name: string;
  email: string;
  password: string;
};

type RegisterErrorCode = "REGISTER_FAILED" | "EMAIL_ALREADY_REGISTERED";

export type RegisterResult =
  | {
      ok: true;
      code: "SUCCESS_REGISTER";
      data: {
        id: number;
        role: string;
      };
    }
  | {
      ok: false;
      code: RegisterErrorCode;
    };
