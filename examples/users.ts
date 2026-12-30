import { Model, QuerySet, field, getModelMetadata } from "queryset-ts";

export class UserQuerySet extends QuerySet<User> {
  forWorkspace(workspaceId: string) {
    return this.filter({ workspaceId });
  }

  active() {
    return this.filter({ active: true });
  }
}

export class User extends Model {
  static readonly table = "users";
  static readonly objects = new UserQuerySet(User);

  @field.uuid({ primaryKey: true })
  id!: string;

  @field.uuid()
  workspaceId!: string;

  @field.string({ maxLength: 255 })
  name!: string;

  @field.boolean({ default: true })
  active!: boolean;

  deactivate() {
    this.active = false;
  }
}

const members = User.objects.forWorkspace("8f14e45f-ceea-467f-a9b6-1d2c3e4f5a6b");
const directory = members.orderBy("name").active();

console.log("Fields:", getModelMetadata(User).fields);
console.log("Manager:", User.objects.inspect());
console.log("Members:", members.inspect());
console.log("Directory:", directory.inspect());
