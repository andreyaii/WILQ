package cit.appdev.wilq.account.mapper;

import cit.appdev.wilq.account.dto.response.AccountResponse;
import cit.appdev.wilq.account.entity.Account;

public class AccountMapper {

    public static AccountResponse toResponse(Account account) {
        return new AccountResponse(
                account.getId(),
                account.getUsername(),
                account.getRole().getRoleName());
    }
}
