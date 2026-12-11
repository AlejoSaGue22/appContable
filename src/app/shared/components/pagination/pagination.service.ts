import { inject, Injectable, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';

@Injectable({
    providedIn: 'root'
})
export class PaginationService {

    private activateRoute = inject(ActivatedRoute);

    currentPage = toSignal(
        this.activateRoute.queryParamMap.pipe(
            map((params) => params.get('page') ? +params.get('page')! : 1),
            map((page) => (isNaN(page) ? 1 : Math.max(1, page)))
        ),
        {
            initialValue: 1
        }
    );

    currentLimit = toSignal(
        this.activateRoute.queryParamMap.pipe(
            map((params) => {
                const limit = Number(params.get('limit'));
                return [10, 25, 50, 100].includes(limit) ? limit : 10;
            })
        ),
        {
            initialValue: 10
        }
    );

    totalItems = signal(0);
    pageSize = signal(1);
}
