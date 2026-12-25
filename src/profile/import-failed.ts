/** Why an import could not be done; `reason` is a key of `skills.errors`. */
export class ImportFailed extends Error {
    constructor(readonly reason: 'not_found' | 'rate_limited' | 'unavailable' | 'no_repositories' | 'nothing_found' | 'no_cv_text') {
        super(reason);
    }
}
