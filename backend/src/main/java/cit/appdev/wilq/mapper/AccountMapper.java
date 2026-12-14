package cit.appdev.wilq.mapper;

import cit.appdev.wilq.dto.response.AccountResponse;
import cit.appdev.wilq.entity.account.Account;

public class AccountMapper {

    public static AccountResponse toResponse(Account account) {
        return new AccountResponse(
                account.getId(),
                account.getUsername(),
                account.getRole().getRoleName(),
                account.getEmail());
    }
}
