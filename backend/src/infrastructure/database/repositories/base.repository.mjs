// Repository base classes. Application services never touch MongoDB
// collections directly: they go through a repository of the aggregate.
// Every method accepts { session } so it can join the current transaction.

// Read + insert only (used as-is for append-only collections such as auditLogs).
export class ReadRepository {
  constructor(db, name, clock) {
    this.collection = db.collection(name);
    this.name = name;
    this.now = () => new Date(clock());
  }
  findById(id, { session, projection } = {}) {
    return this.collection.findOne({ _id: id }, { session, projection });
  }
  findOne(filter, { session, projection, sort } = {}) {
    return this.collection.findOne(filter, { session, projection, sort });
  }
  find(filter = {}, { session, projection, sort, limit } = {}) {
    let cursor = this.collection.find(filter, { session, projection });
    if (sort) cursor = cursor.sort(sort);
    if (limit) cursor = cursor.limit(limit);
    return cursor.toArray();
  }
  findByIds(ids, options = {}) {
    return this.find({ _id: { $in: ids } }, options);
  }
  count(filter = {}, { session } = {}) {
    return this.collection.countDocuments(filter, { session });
  }
  distinct(field, filter = {}, { session } = {}) {
    return this.collection.distinct(field, filter, { session });
  }
  async insert(doc, { session } = {}) {
    const now = this.now();
    const row = { createdAt: now, updatedAt: now, ...doc };
    await this.collection.insertOne(row, { session });
    return row;
  }
  async insertMany(docs, { session } = {}) {
    if (!docs.length) return [];
    const now = this.now();
    const rows = docs.map((d) => ({ createdAt: now, updatedAt: now, ...d }));
    await this.collection.insertMany(rows, { session });
    return rows;
  }
}

// Full repository: updates always refresh updatedAt.
export class Repository extends ReadRepository {
  stamp(update) {
    return { ...update, $set: { ...(update.$set || {}), updatedAt: this.now() } };
  }
  updateById(id, set, { session } = {}) {
    return this.collection.updateOne({ _id: id }, this.stamp({ $set: set }), { session });
  }
  updateOne(filter, update, { session, upsert } = {}) {
    return this.collection.updateOne(filter, this.stamp(update), { session, upsert });
  }
  updateMany(filter, update, { session } = {}) {
    return this.collection.updateMany(filter, this.stamp(update), { session });
  }
  findOneAndUpdate(filter, update, { session, upsert, returnDocument = "after" } = {}) {
    return this.collection.findOneAndUpdate(filter, this.stamp(update), { session, upsert, returnDocument });
  }
  replace(id, doc, { session } = {}) {
    const now = this.now();
    return this.collection.replaceOne({ _id: id }, { createdAt: now, ...doc, _id: id, updatedAt: now }, { session, upsert: true });
  }
}

// Ephemeral collections (tokens, codes, counters) may also delete.
export class EphemeralRepository extends Repository {
  deleteOne(filter, { session } = {}) {
    return this.collection.deleteOne(filter, { session });
  }
  deleteMany(filter, { session } = {}) {
    return this.collection.deleteMany(filter, { session });
  }
  findOneAndDelete(filter, { session } = {}) {
    return this.collection.findOneAndDelete(filter, { session });
  }
}
