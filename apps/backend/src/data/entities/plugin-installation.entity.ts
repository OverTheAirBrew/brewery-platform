import {
  Column,
  CreatedAt,
  DataType,
  Default,
  Model,
  PrimaryKey,
  Table,
  UpdatedAt,
} from 'sequelize-typescript';

export type PluginInstallationStatus =
  'starting' | 'inactive' | 'active' | 'degraded' | 'error';

export interface RepositoryPluginInstallation {
  id?: string;
  packageName: string;
  version: string;
  repository?: string | null;
  status: PluginInstallationStatus;
  config?: Record<string, unknown>;
  error?: string | null;
  activatedAt?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

@Table({
  modelName: 'plugin-installations',
})
export class PluginInstallation extends Model<RepositoryPluginInstallation> {
  @Default(DataType.UUIDV4)
  @PrimaryKey
  @Column(DataType.UUID)
  id: string;

  @Column({
    type: DataType.STRING,
    allowNull: false,
    unique: true,
  })
  packageName: string;

  @Column({
    type: DataType.STRING,
    allowNull: false,
  })
  version: string;

  @Column({
    type: DataType.STRING,
    allowNull: true,
  })
  repository: string | null;

  @Column({
    type: DataType.STRING,
    allowNull: false,
    defaultValue: 'inactive',
  })
  status: PluginInstallationStatus;

  @Column({
    type: DataType.JSON,
    allowNull: false,
    defaultValue: {},
  })
  config: Record<string, unknown>;

  @Column({
    type: DataType.TEXT,
    allowNull: true,
  })
  error: string | null;

  @Column({
    type: DataType.DATE,
    allowNull: true,
  })
  activatedAt: Date | null;

  @CreatedAt
  createdAt?: Date;

  @UpdatedAt
  updatedAt?: Date;
}
