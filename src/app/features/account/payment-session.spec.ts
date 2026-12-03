import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Subject } from 'rxjs';
import { AuthService, I18nService, PaymentService, ToastService } from '../../core/services';
import { ProUpgradeDialogComponent } from '../../components/pro-upgrade-dialog/pro-upgrade-dialog.component';
import { TranscriptService } from '../video/transcript.service';

describe('Checkout account isolation', () => {
    let owner: string;
    let logout: Subject<void>;
    let http: HttpTestingController;
    let payment: PaymentService;
    let toast: {error:jasmine.Spy;success:jasmine.Spy};
    beforeEach(() => {
        owner='account-a';logout=new Subject();toast={error:jasmine.createSpy(),success:jasmine.createSpy()};
        TestBed.configureTestingModule({imports:[ProUpgradeDialogComponent],providers:[provideHttpClient(),provideHttpClientTesting(),
            {provide:AuthService,useValue:{logoutEvent:logout,subscriptionTier:()=> 'free',getToken:()=> 'test-token',captureSession:()=>({userId:owner,generation:0}),isCurrentSession:(session:{userId:string})=>session.userId===owner}},
            {provide:ToastService,useValue:toast},{provide:I18nService,useValue:{t:(key:string)=>key}},
            {provide:TranscriptService,useValue:{}},
        ]});
        payment=TestBed.inject(PaymentService);http=TestBed.inject(HttpTestingController);
    });
    afterEach(()=>{payment.clearOrder();http.verify();});
    it('shows the hosted checkout alone when bank transfer details are unavailable', () => {
        const recoveredOrder = {
            orderCode: 12345678, plan: 'pro_1m', amount: 49000, description: 'V12345678',
            checkoutUrl: 'https://pay.payos.vn/web/example', qrCode: '',
        };
        payment.currentOrder.set(recoveredOrder);
        const fixture = TestBed.createComponent(ProUpgradeDialogComponent);
        fixture.detectChanges();
        const dialog = fixture.nativeElement as HTMLElement;
        expect(dialog.querySelector('.btn-checkout-link')).not.toBeNull();
        expect(dialog.querySelector('.qr-box, .qr-hint, .bank-details-table')).toBeNull();

        const qrCode = 'data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA=';
        payment.currentOrder.set({
            ...recoveredOrder, qrCode, accountNumber: '12345', bin: '970422',
        });
        fixture.detectChanges();
        expect(dialog.querySelector('.qr-box img')?.getAttribute('src')).toBe(qrCode);
        expect(dialog.querySelector('.qr-hint')).not.toBeNull();
        expect(dialog.querySelector('.bank-details-table')?.textContent).toContain('12345');
    });
    it('discards a checkout response after account switch and stops the creating state',()=>{
        let result:unknown='pending';payment.createOrder().subscribe(value=>{result=value;});
        const request=http.expectOne('/api/payment/create-order');
        owner='account-b';logout.next();
        request.flush({success:true,orderCode:123,plan:'pro_1m',amount:49000,checkoutUrl:'https://pay.example',qrCode:'test'});
        expect(result).toBeNull();expect(payment.currentOrder()).toBeNull();expect(payment.isCreating()).toBeFalse();expect(toast.success).not.toHaveBeenCalled();
    });
    it('ignores an ambiguous late response after the checkout is dismissed',()=>{
        payment.createOrder().subscribe();const request=http.expectOne('/api/payment/create-order');payment.clearOrder();
        request.flush({success:true,orderCode:456});
        expect(payment.currentOrder()).toBeNull();expect(payment.isCreating()).toBeFalse();
    });
    it('does not display an old account payment error to a different account',()=>{
        payment.createOrder().subscribe();const request=http.expectOne('/api/payment/create-order');owner='account-b';logout.next();
        request.flush({error:'old-account-error'},{status:500,statusText:'Failure'});
        expect(toast.error).not.toHaveBeenCalled();expect(payment.currentOrder()).toBeNull();
    });
});
