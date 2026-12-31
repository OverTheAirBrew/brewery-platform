import {
  Column,
  CreatedAt,
  DataType,
  Default,
  Model,
  PrimaryKey,
  Table,
} from 'sequelize-typescript';

export interface RepositoryPluginRepository {
  id?: string;
  repository: string;
  createdAt?: Date;
}

@Table({
  modelName: 'plugin-repositories',
  timestamps: false,
})
export class PluginRepository extends Model<RepositoryPluginRepository> {
  @Default(DataType.UUIDV4)
  @PrimaryKey
  @Column(DataType.UUID)
  id: string;

  @Column({
    type: DataType.STRING,
    allowNull: false,
    unique: true,
  })
  repository: string;

  @CreatedAt
  createdAt?: Date;
}
