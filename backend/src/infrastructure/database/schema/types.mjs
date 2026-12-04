// BSON type helpers for $jsonSchema validators. Every document has a string
// _id (32 hex characters, or a readable code for reference data), createdAt
// and updatedAt (set by the repositories).
export const str = (description) => ({ bsonType: "string", description });
export const strOrNull = (description) => ({ bsonType: ["string", "null"], description });
export const date = (description) => ({ bsonType: "date", description });
export const dateOrNull = (description) => ({ bsonType: ["date", "null"], description });
export const bool = (description) => ({ bsonType: "bool", description });
export const int = (description, extra = {}) => ({ bsonType: "int", description, ...extra });
export const num = (description, extra = {}) => ({ bsonType: ["int", "long", "double", "decimal"], description, ...extra });
export const numOrNull = (description, extra = {}) => ({ bsonType: ["int", "long", "double", "decimal", "null"], description, ...extra });
export const enumOf = (values, description) => ({ enum: values, description });
export const refs = (description) => ({ bsonType: "array", items: { bsonType: "string" }, description });
export const object = (description) => ({ bsonType: ["object", "null"], description });
export const array = (description) => ({ bsonType: "array", description });

export const timestamps = {
  createdAt: date("Creation time (set by the repository)"),
  updatedAt: date("Last modification time (set by the repository)"),
};

export const collection = ({ name, description, required = [], properties = {}, indexes = [] }) => ({
  name,
  description,
  validator: properties
    ? {
        $jsonSchema: {
          bsonType: "object",
          title: name,
          description,
          required: ["_id", ...required],
          properties: { _id: str("Identifier"), ...properties, ...timestamps },
        },
      }
    : null,
  indexes,
});

export const ROLES = ["STUDENT", "TEACHER", "RESULTS_OFFICER", "COURSE_ADMIN", "ADMIN"];
export const MARK_STATUSES = ["DRAFT", "SUBMITTED", "VALIDATED", "PUBLISHED"];
