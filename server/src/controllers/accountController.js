import { Account } from '../models/Account.js';
import { Transaction } from '../models/Transaction.js';
import { AppError } from '../middleware/errorHandler.js';
import { createLedgerTransaction } from '../services/ledgerService.js';
import { createAccountSchema, transferSchema, updateAccountSchema } from '../validators/accountValidators.js';

export async function listAccounts(req, res, next) {
  try {
    const includeArchived = req.query.includeArchived === 'true';
    const filter = { userId: req.user.id };
    if (!includeArchived) {
      filter.isArchived = false;
    }

    const accounts = await Account.find(filter).sort({ isArchived: 1, isInvestmentAccount: 1, createdAt: 1 });

    let spendingBalancePaise = 0;
    let investmentBalancePaise = 0;
    for (const acc of accounts) {
      if (acc.isArchived) continue;
      if (acc.isInvestmentAccount || acc.type === 'investment') {
        investmentBalancePaise += acc.currentBalancePaise;
      } else {
        spendingBalancePaise += acc.currentBalancePaise;
      }
    }

    res.json({
      success: true,
      data: {
        accounts,
        summary: {
          spendingBalancePaise,
          investmentBalancePaise,
          totalNetWorthPaise: spendingBalancePaise + investmentBalancePaise,
          activeCount: accounts.filter((a) => !a.isArchived).length,
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function createAccount(req, res, next) {
  try {
    const parsed = createAccountSchema.parse(req.body);

    if (parsed.clientId) {
      const existing = await Account.findOne({ userId: req.user.id, clientId: parsed.clientId });
      if (existing) {
        return res.status(200).json({ success: true, data: { account: existing, deduplicated: true } });
      }
    }

    const isInvestment = parsed.type === 'investment' ? true : Boolean(parsed.isInvestmentAccount);

    const account = await Account.create({
      userId: req.user.id,
      name: parsed.name,
      type: parsed.type,
      isInvestmentAccount: isInvestment,
      openingBalancePaise: parsed.openingBalancePaise,
      currentBalancePaise: parsed.openingBalancePaise,
      currency: parsed.currency,
      description: parsed.description,
      icon: parsed.icon,
      color: parsed.color,
      clientId: parsed.clientId || undefined,
    });

    res.status(201).json({
      success: true,
      data: { account },
    });
  } catch (err) {
    next(err);
  }
}

export async function getAccount(req, res, next) {
  try {
    const account = await Account.findOne({ _id: req.params.id, userId: req.user.id });
    if (!account) {
      throw new AppError('Account not found', 404, 'ACCOUNT_NOT_FOUND');
    }
    res.json({ success: true, data: { account } });
  } catch (err) {
    next(err);
  }
}

export async function updateAccount(req, res, next) {
  try {
    const parsed = updateAccountSchema.parse(req.body);
    const account = await Account.findOne({ _id: req.params.id, userId: req.user.id });
    if (!account) {
      throw new AppError('Account not found', 404, 'ACCOUNT_NOT_FOUND');
    }

    if (parsed.name !== undefined) account.name = parsed.name;
    if (parsed.type !== undefined) account.type = parsed.type;
    if (parsed.type === 'investment') {
      account.isInvestmentAccount = true;
    } else if (parsed.isInvestmentAccount !== undefined) {
      account.isInvestmentAccount = parsed.isInvestmentAccount;
    }
    if (parsed.openingBalancePaise !== undefined) {
      const delta = parsed.openingBalancePaise - account.openingBalancePaise;
      account.openingBalancePaise = parsed.openingBalancePaise;
      account.currentBalancePaise += delta;
    }
    if (parsed.currency !== undefined) account.currency = parsed.currency;
    if (parsed.description !== undefined) account.description = parsed.description;
    if (parsed.icon !== undefined) account.icon = parsed.icon;
    if (parsed.color !== undefined) account.color = parsed.color;
    account.syncVersion = (account.syncVersion || 1) + 1;

    await account.save();

    res.json({ success: true, data: { account } });
  } catch (err) {
    next(err);
  }
}

export async function toggleArchiveAccount(req, res, next) {
  try {
    const account = await Account.findOne({ _id: req.params.id, userId: req.user.id });
    if (!account) {
      throw new AppError('Account not found', 404, 'ACCOUNT_NOT_FOUND');
    }

    const nextState = req.body?.isArchived !== undefined ? Boolean(req.body.isArchived) : !account.isArchived;
    account.isArchived = nextState;
    account.syncVersion = (account.syncVersion || 1) + 1;
    await account.save();

    res.json({ success: true, data: { account } });
  } catch (err) {
    next(err);
  }
}

export async function getAccountHistory(req, res, next) {
  try {
    const account = await Account.findOne({ _id: req.params.id, userId: req.user.id });
    if (!account) {
      throw new AppError('Account not found', 404, 'ACCOUNT_NOT_FOUND');
    }

    const transactions = await Transaction.find({
      userId: req.user.id,
      isDeleted: false,
      $or: [{ accountId: account._id }, { destinationAccountId: account._id }],
    })
      .sort({ date: -1, createdAt: -1 })
      .limit(200)
      .populate('accountId', 'name type color')
      .populate('destinationAccountId', 'name type color');

    // Compute running balance snapshots chronologically from openingBalancePaise
    const chronological = [...transactions].reverse();
    let runningPaise = account.openingBalancePaise;
    const balanceTimeline = [
      {
        label: 'Opening',
        date: account.createdAt,
        balancePaise: runningPaise,
      },
    ];

    for (const tx of chronological) {
      const isSource = tx.accountId?._id?.toString() === account._id.toString() || tx.accountId?.toString() === account._id.toString();
      if (tx.type === 'income' && isSource) {
        runningPaise += tx.amountPaise;
      } else if (tx.type === 'expense' && isSource) {
        runningPaise -= tx.amountPaise;
      } else if (tx.type === 'transfer') {
        if (isSource) {
          runningPaise -= tx.amountPaise;
        } else {
          runningPaise += tx.amountPaise;
        }
      }
      balanceTimeline.push({
        transactionId: tx._id.toString(),
        date: tx.date,
        label: tx.description || tx.type,
        balancePaise: runningPaise,
      });
    }

    res.json({
      success: true,
      data: {
        account,
        transactions,
        balanceTimeline,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function transferBetweenAccounts(req, res, next) {
  try {
    const parsed = transferSchema.parse(req.body);
    const { transaction, deduplicated } = await createLedgerTransaction(req.user.id, {
      type: 'transfer',
      accountId: parsed.sourceAccountId,
      destinationAccountId: parsed.destinationAccountId,
      amountPaise: parsed.amountPaise,
      paymentMethod: parsed.paymentMethod,
      date: parsed.date,
      description: parsed.description,
      notes: parsed.notes,
      clientId: parsed.clientId,
      idempotencyKey: parsed.idempotencyKey,
    });

    const [sourceAccount, destinationAccount] = await Promise.all([
      Account.findOne({ _id: parsed.sourceAccountId, userId: req.user.id }),
      Account.findOne({ _id: parsed.destinationAccountId, userId: req.user.id }),
    ]);

    res.status(deduplicated ? 200 : 201).json({
      success: true,
      data: {
        transaction,
        sourceAccount,
        destinationAccount,
        deduplicated,
      },
    });
  } catch (err) {
    next(err);
  }
}
